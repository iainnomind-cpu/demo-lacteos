"use client";

// Estado global del sistema y todas las operaciones de escritura.
// Cada accion actualiza el estado en memoria y lo manda a la capa de datos.

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { hoyISO } from "./dates";
import { totalVenta, cantidadBase, r1, r2 } from "./calc";
import * as repo from "./repo";
import type {
  CategoriaGasto,
  Cliente,
  Cuajada,
  CuajadaProducto,
  DataState,
  Despacho,
  DespachoLinea,
  DiaRuta,
  ID,
  Movimiento,
  Producto,
  Proveedor,
  TipoMovimiento,
  Venta,
  VentaLinea,
} from "./types";

function nuevoId(pre: string): string {
  const base =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${pre}-${base}`;
}

function folio(pre: string, n: number): string {
  return `${pre}-${`${n + 1}`.padStart(5, "0")}`;
}

export interface Acciones {
  // acopio
  agregarProveedor(datos: Omit<Proveedor, "id" | "activo">): Promise<void>;
  registrarEntrega(datos: {
    proveedor_id: ID;
    fecha: string;
    litros: number;
    tambos: number;
    nota?: string;
  }): Promise<void>;
  marcarSemanaPagada(desde: string, hasta: string): Promise<void>;
  // produccion
  registrarCuajada(datos: {
    fecha: string;
    proveedor_id: ID;
    litros: number;
    insumos_costo: number;
    productos: CuajadaProducto[];
    nota?: string;
  }): Promise<void>;
  // inventario
  movimientoManual(datos: {
    producto_id: ID;
    tipo: Extract<TipoMovimiento, "merma" | "ajuste">;
    cantidad: number;
    referencia: string;
  }): Promise<void>;
  // catalogos comerciales
  agregarCliente(datos: Omit<Cliente, "id" | "saldo" | "activo">): Promise<void>;
  fijarPrecioCliente(cliente_id: ID, producto_id: ID, precio: number): Promise<void>;
  guardarPedidoRecurrente(datos: {
    cliente_id: ID;
    producto_id: ID;
    cantidad: number;
    dia: DiaRuta;
  }): Promise<void>;
  quitarPedidoRecurrente(id: ID): Promise<void>;
  actualizarPrecioLista(producto_id: ID, precio: number): Promise<void>;
  // ruta
  abrirDespacho(datos: {
    fecha: string;
    dia: DiaRuta;
    repartidor: string;
    lineas: { producto_id: ID; cargado: number }[];
  }): Promise<ID>;
  registrarVenta(datos: {
    canal: "ruta" | "changui";
    despacho_id: ID | null;
    cliente_id: ID | null;
    cliente_libre?: string;
    lineas: VentaLinea[];
    nota?: string;
  }): Promise<Venta>;
  cerrarDespacho(datos: {
    despacho_id: ID;
    retornos: { producto_id: ID; retornado: number; merma: number }[];
    efectivo_contado: number;
    nota?: string;
  }): Promise<void>;
  // gastos
  registrarGasto(datos: {
    fecha: string;
    categoria: CategoriaGasto;
    concepto: string;
    monto: number;
    proveedor?: string;
  }): Promise<void>;
  reiniciarDemo(): void;
  /** Sube a la nube lo que se capturó sin conexión. */
  sincronizar(): Promise<void>;
  /** Trae el respaldo de la nube y reemplaza lo local (equipo nuevo). */
  traerDeLaNube(): Promise<void>;
}

/** Cómo está el sistema respecto a la red, para mostrarlo sin ambigüedad. */
export interface Conexion {
  enLinea: boolean;
  /** Cambios guardados aquí que todavía no están en la nube. */
  pendientes: number;
  sincronizando: boolean;
  ultima?: string;
  /** Hay respaldo en la nube configurado. Sin esto el sistema es solo local. */
  hayNube: boolean;
  aviso?: string;
}

interface Tienda {
  state: DataState;
  listo: boolean;
  error: string | null;
  modo: "local" | "local+nube";
  conexion: Conexion;
  acciones: Acciones;
}

const Ctx = createContext<Tienda | null>(null);

export function ProveedorDatos({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DataState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [conexion, setConexion] = useState<Conexion>({
    enLinea: true,
    pendientes: 0,
    sincronizando: false,
    hayNube: repo.hayNube,
  });

  const refrescarPendientes = useCallback(async () => {
    const pendientes = await repo.contarPendientes();
    const ultima = await repo.ultimaSincronizacion();
    setConexion((c) => ({ ...c, pendientes, ultima }));
  }, []);

  /** Intenta subir la cola; se llama al arrancar y al recuperar la señal. */
  const sincronizar = useCallback(async () => {
    if (!repo.hayNube) return;
    setConexion((c) => ({ ...c, sincronizando: true, aviso: undefined }));
    const r = await repo.sincronizar();
    setConexion((c) => ({
      ...c,
      sincronizando: false,
      pendientes: r.pendientes,
      aviso: r.estado === "error" ? r.mensaje : undefined,
    }));
    if (r.estado === "subido") await refrescarPendientes();
  }, [refrescarPendientes]);

  useEffect(() => {
    repo
      .cargarEstado()
      .then((s) => {
        setState(s);
        void refrescarPendientes();
      })
      .catch((e: Error) => setError(e.message));
  }, [refrescarPendientes]);

  // La señal va y viene en la ruta: el sistema la vigila y sube la cola sola
  // en cuanto vuelve, sin que nadie tenga que acordarse.
  useEffect(() => {
    const actualizar = () => {
      const enLinea = navigator.onLine;
      setConexion((c) => ({ ...c, enLinea }));
      if (enLinea) void sincronizar();
    };
    actualizar();
    window.addEventListener("online", actualizar);
    window.addEventListener("offline", actualizar);
    return () => {
      window.removeEventListener("online", actualizar);
      window.removeEventListener("offline", actualizar);
    };
  }, [sincronizar]);

  const aplicar = useCallback(
    (fn: (prev: DataState) => DataState) => {
      setState((prev) => (prev ? fn(prev) : prev));
      void refrescarPendientes();
    },
    [refrescarPendientes],
  );

  const acciones: Acciones = {
    async agregarProveedor(datos) {
      const fila: Proveedor = { id: nuevoId("v"), activo: true, ...datos };
      await repo.insertar("proveedores", fila);
      aplicar((p) => ({ ...p, proveedores: [...p.proveedores, fila] }));
    },

    async registrarEntrega(datos) {
      const prov = state?.proveedores.find((x) => x.id === datos.proveedor_id);
      const fila = {
        id: nuevoId("e"),
        proveedor_id: datos.proveedor_id,
        fecha: datos.fecha,
        litros: r1(datos.litros),
        precio_litro: prov?.precio_litro ?? 0,
        tambos: datos.tambos,
        nota: datos.nota,
        pagada: false,
      };
      await repo.insertar("entregas", fila);
      aplicar((p) => ({ ...p, entregas: [...p.entregas, fila] }));
    },

    async marcarSemanaPagada(desde, hasta) {
      const ids = (state?.entregas ?? [])
        .filter((e) => e.fecha >= desde && e.fecha <= hasta && !e.pagada)
        .map((e) => e.id);
      for (const id of ids) await repo.actualizar("entregas", id, { pagada: true });
      aplicar((p) => ({
        ...p,
        entregas: p.entregas.map((e) => (ids.includes(e.id) ? { ...e, pagada: true } : e)),
      }));
    },

    async registrarCuajada(datos) {
      const n = (state?.cuajadas.length ?? 0) + 1;
      const cuajada: Cuajada = {
        id: nuevoId("cj"),
        folio: `CJ-${`${n}`.padStart(4, "0")}`,
        fecha: datos.fecha,
        proveedor_id: datos.proveedor_id,
        litros: r1(datos.litros),
        insumos_costo: r2(datos.insumos_costo),
        productos: datos.productos.filter((l) => l.kilos > 0),
        nota: datos.nota,
      };
      const movs: Movimiento[] = cuajada.productos.map((l) => ({
        id: nuevoId("m"),
        fecha: cuajada.fecha,
        producto_id: l.producto_id,
        tipo: "produccion",
        cantidad: l.kilos,
        referencia: cuajada.folio,
      }));
      await repo.insertar("cuajadas", cuajada);
      await repo.insertarVarias("movimientos", movs);
      aplicar((p) => ({
        ...p,
        cuajadas: [...p.cuajadas, cuajada],
        movimientos: [...p.movimientos, ...movs],
      }));
    },

    async movimientoManual(datos) {
      const mov: Movimiento = {
        id: nuevoId("m"),
        fecha: hoyISO(),
        producto_id: datos.producto_id,
        tipo: datos.tipo,
        cantidad: r1(datos.cantidad),
        referencia: datos.referencia,
      };
      await repo.insertar("movimientos", mov);
      aplicar((p) => ({ ...p, movimientos: [...p.movimientos, mov] }));
    },

    async agregarCliente(datos) {
      const fila: Cliente = { id: nuevoId("c"), saldo: 0, activo: true, ...datos };
      await repo.insertar("clientes", fila);
      aplicar((p) => ({ ...p, clientes: [...p.clientes, fila] }));
    },

    async fijarPrecioCliente(cliente_id, producto_id, precio) {
      const existente = state?.precios_cliente.find(
        (x) => x.cliente_id === cliente_id && x.producto_id === producto_id,
      );
      if (existente) {
        await repo.actualizar("precios_cliente", existente.id, { precio });
        aplicar((p) => ({
          ...p,
          precios_cliente: p.precios_cliente.map((x) =>
            x.id === existente.id ? { ...x, precio } : x,
          ),
        }));
        return;
      }
      const fila = { id: nuevoId("pc"), cliente_id, producto_id, precio };
      await repo.insertar("precios_cliente", fila);
      aplicar((p) => ({ ...p, precios_cliente: [...p.precios_cliente, fila] }));
    },

    async guardarPedidoRecurrente(datos) {
      const existente = state?.pedidos_recurrentes.find(
        (x) =>
          x.cliente_id === datos.cliente_id &&
          x.producto_id === datos.producto_id &&
          x.dia === datos.dia,
      );
      if (existente) {
        await repo.actualizar("pedidos_recurrentes", existente.id, { cantidad: datos.cantidad });
        aplicar((p) => ({
          ...p,
          pedidos_recurrentes: p.pedidos_recurrentes.map((x) =>
            x.id === existente.id ? { ...x, cantidad: datos.cantidad } : x,
          ),
        }));
        return;
      }
      const fila = { id: nuevoId("pr"), ...datos };
      await repo.insertar("pedidos_recurrentes", fila);
      aplicar((p) => ({ ...p, pedidos_recurrentes: [...p.pedidos_recurrentes, fila] }));
    },

    async quitarPedidoRecurrente(id) {
      await repo.eliminar("pedidos_recurrentes", id);
      aplicar((p) => ({
        ...p,
        pedidos_recurrentes: p.pedidos_recurrentes.filter((x) => x.id !== id),
      }));
    },

    async actualizarPrecioLista(producto_id, precio) {
      await repo.actualizar("productos", producto_id, { precio_lista: precio });
      aplicar((p) => ({
        ...p,
        productos: p.productos.map((x): Producto =>
          x.id === producto_id ? { ...x, precio_lista: precio } : x,
        ),
      }));
    },

    async abrirDespacho(datos) {
      const lineas: DespachoLinea[] = datos.lineas
        .filter((l) => l.cargado > 0)
        .map((l) => ({ producto_id: l.producto_id, cargado: r1(l.cargado), retornado: 0, merma: 0 }));
      const despacho: Despacho = {
        id: nuevoId("d"),
        fecha: datos.fecha,
        dia: datos.dia,
        repartidor: datos.repartidor,
        estado: "en_ruta",
        lineas,
        efectivo_contado: null,
      };
      const movs: Movimiento[] = lineas.map((l) => ({
        id: nuevoId("m"),
        fecha: despacho.fecha,
        producto_id: l.producto_id,
        tipo: "carga",
        cantidad: l.cargado,
        referencia: `Carga ruta ${datos.dia} ${datos.fecha}`,
      }));
      await repo.insertar("despachos", despacho);
      await repo.insertarVarias("movimientos", movs);
      aplicar((p) => ({
        ...p,
        despachos: [...p.despachos, despacho],
        movimientos: [...p.movimientos, ...movs],
      }));
      return despacho.id;
    },

    async registrarVenta(datos) {
      const n = state?.ventas.length ?? 0;
      const total = totalVenta(datos.lineas);
      const ahora = new Date();
      const venta: Venta = {
        id: nuevoId("vt"),
        folio: folio("T", n),
        fecha: hoyISO(),
        hora: `${`${ahora.getHours()}`.padStart(2, "0")}:${`${ahora.getMinutes()}`.padStart(2, "0")}`,
        canal: datos.canal,
        despacho_id: datos.despacho_id,
        cliente_id: datos.cliente_id,
        cliente_libre: datos.cliente_libre,
        lineas: datos.lineas,
        total,
        pagado: total,
        nota: datos.nota,
      };
      const movs: Movimiento[] =
        datos.canal === "changui"
          ? datos.lineas.map((l) => ({
              id: nuevoId("m"),
              fecha: venta.fecha,
              producto_id: l.producto_id,
              tipo: "venta_changui" as TipoMovimiento,
              cantidad: r2(cantidadBase(l)),
              referencia: `Changüí ${venta.folio}`,
            }))
          : [];
      await repo.insertar("ventas", venta);
      await repo.insertarVarias("movimientos", movs);
      aplicar((p) => ({
        ...p,
        ventas: [...p.ventas, venta],
        movimientos: [...p.movimientos, ...movs],
      }));
      return venta;
    },

    async cerrarDespacho(datos) {
      const despacho = state?.despachos.find((d) => d.id === datos.despacho_id);
      if (!despacho) return;
      const lineas: DespachoLinea[] = despacho.lineas.map((l) => {
        const r = datos.retornos.find((x) => x.producto_id === l.producto_id);
        return { ...l, retornado: r1(r?.retornado ?? 0), merma: r1(r?.merma ?? 0) };
      });
      const movs: Movimiento[] = [];
      for (const l of lineas) {
        if (l.retornado > 0) {
          movs.push({
            id: nuevoId("m"),
            fecha: hoyISO(),
            producto_id: l.producto_id,
            tipo: "retorno",
            cantidad: l.retornado,
            referencia: `Retorno ruta ${despacho.fecha}`,
          });
        }
        if (l.merma > 0) {
          movs.push({
            id: nuevoId("m"),
            fecha: hoyISO(),
            producto_id: l.producto_id,
            tipo: "merma",
            cantidad: l.merma,
            referencia: `Merma ruta ${despacho.fecha}`,
          });
        }
      }
      const cambios = {
        lineas,
        estado: "cerrado" as const,
        efectivo_contado: r2(datos.efectivo_contado),
        nota: datos.nota,
      };
      await repo.actualizar("despachos", despacho.id, cambios);
      await repo.insertarVarias("movimientos", movs);
      aplicar((p) => ({
        ...p,
        despachos: p.despachos.map((d) => (d.id === despacho.id ? { ...d, ...cambios } : d)),
        movimientos: [...p.movimientos, ...movs],
      }));
    },

    async registrarGasto(datos) {
      const fila = { id: nuevoId("g"), ...datos, monto: r2(datos.monto) };
      await repo.insertar("gastos", fila);
      aplicar((p) => ({ ...p, gastos: [...p.gastos, fila] }));
    },

    reiniciarDemo() {
      void repo.reiniciar().then(() => {
        if (typeof window !== "undefined") window.location.reload();
      });
    },

    sincronizar,

    async traerDeLaNube() {
      setConexion((c) => ({ ...c, sincronizando: true, aviso: undefined }));
      try {
        const nuevo = await repo.descargarDeLaNube();
        setState(nuevo);
      } catch (e) {
        setConexion((c) => ({
          ...c,
          aviso: e instanceof Error ? e.message : "No se pudo traer el respaldo",
        }));
      } finally {
        setConexion((c) => ({ ...c, sincronizando: false }));
        await refrescarPendientes();
      }
    },
  };

  return (
    <Ctx.Provider
      value={{
        state: state ?? {
          productos: [],
          proveedores: [],
          entregas: [],
          cuajadas: [],
          movimientos: [],
          clientes: [],
          precios_cliente: [],
          pedidos_recurrentes: [],
          despachos: [],
          ventas: [],
          gastos: [],
        },
        listo: state !== null,
        error,
        modo: repo.modo,
        conexion,
        acciones,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useDatos(): Tienda {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useDatos debe usarse dentro de ProveedorDatos");
  return ctx;
}
