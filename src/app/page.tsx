"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  Aviso,
  Barra,
  Etiqueta,
  Indicador,
  Lecturas,
  Pagina,
  Semaforo,
  Tabla,
  Tarjeta,
  Td,
  Th,
  Vacio,
} from "@/components/ui";
import {
  balanceSemanal,
  cargaSugerida,
  costearCuajada,
  nombreProducto,
  nombreProveedor,
  rendimientoPorProveedor,
  stockBodega,
  stockEnRuta,
  ventasPorProducto,
} from "@/lib/calc";
import { fechaConDia, fromISO, hoyISO, rangoSemanaTexto } from "@/lib/dates";
import { diaTexto, kilos, litros, numero2, pct, pesos, pesosCortos } from "@/lib/format";
import { useDatos } from "@/lib/store";
import type { DiaRuta } from "@/lib/types";

export default function Tablero() {
  const { state, listo } = useDatos();
  const hoy = hoyISO();

  const datos = useMemo(() => {
    const balance = balanceSemanal(state, hoy);
    const porProducto = ventasPorProducto(state, balance.desde, balance.hasta);
    const rend = rendimientoPorProveedor(state);
    const bodega = stockBodega(state);
    const ruta = stockEnRuta(state);
    const dow = fromISO(hoy).getDay();
    const proximoDia: DiaRuta = dow <= 2 || dow > 6 ? "martes" : "sabado";
    const carga = cargaSugerida(state, proximoDia);
    const ultimasCuajadas = [...state.cuajadas]
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.folio.localeCompare(a.folio))
      .slice(0, 6);
    const despachoAbierto = state.despachos.find((d) => d.estado !== "cerrado");
    const difCaja = state.despachos
      .filter((d) => d.estado === "cerrado" && d.efectivo_contado !== null)
      .map((d) => {
        const esperado = state.ventas
          .filter((v) => v.despacho_id === d.id)
          .reduce((s, v) => s + v.total, 0);
        return { despacho: d, diferencia: (d.efectivo_contado ?? 0) - esperado };
      })
      .filter((x) => Math.abs(x.diferencia) > 1)
      .sort((a, b) => b.despacho.fecha.localeCompare(a.despacho.fecha))
      .slice(0, 3);
    return { balance, porProducto, rend, bodega, ruta, proximoDia, carga, ultimasCuajadas, despachoAbierto, difCaja };
  }, [state, hoy]);

  if (!listo) {
    return (
      <Pagina titulo="Tablero">
        <Vacio>Cargando información...</Vacio>
      </Pagina>
    );
  }

  const { balance, porProducto, rend, bodega, ruta, proximoDia, carga, ultimasCuajadas, despachoAbierto, difCaja } =
    datos;
  const maxVenta = Math.max(1, ...porProducto.map((f) => f.importe));
  const alertasRend = rend.filas.filter((f) => f.alerta);
  const faltantes = carga.filter((c) => c.faltante > 0);

  // Semáforo: cuatro luces que responden "¿qué necesita atención hoy?".
  const luces: { area: string; tono: "verde" | "ambar" | "rojo"; estado: string; nota: string }[] = [
    {
      area: "Calidad de la leche",
      tono: alertasRend.length > 0 ? "rojo" : "verde",
      estado: alertasRend.length > 0 ? `${alertasRend.length} por revisar` : "En orden",
      nota:
        alertasRend.length > 0
          ? alertasRend.map((f) => nombreProveedor(state, f.proveedor_id)).join(", ")
          : "Todos los lecheros rinden normal",
    },
    {
      area: `Producto para el ${diaTexto(proximoDia)}`,
      tono: faltantes.length > 0 ? "rojo" : "verde",
      estado: faltantes.length > 0 ? `Faltan ${faltantes.length}` : "Alcanza",
      nota:
        faltantes.length > 0
          ? faltantes.map((c) => nombreProducto(state, c.producto_id)).join(", ")
          : "La bodega cubre el pedido",
    },
    {
      area: "Caja de las rutas",
      tono: difCaja.length > 0 ? "rojo" : "verde",
      estado: difCaja.length > 0 ? `${difCaja.length} sin aclarar` : "Cuadrada",
      nota:
        difCaja.length > 0
          ? `Diferencia de ${pesos(difCaja.reduce((s, x) => s + x.diferencia, 0))}`
          : "El efectivo coincide con lo vendido",
    },
    {
      area: "Margen de la semana",
      tono: balance.margen_pct >= 15 ? "verde" : balance.margen_pct >= 5 ? "ambar" : "rojo",
      estado: pct(balance.margen_pct),
      nota: `Utilidad de ${pesosCortos(balance.utilidad)}`,
    },
  ];
  const porAtender = luces.filter((l) => l.tono !== "verde").length;

  return (
    <Pagina
      titulo="Tablero de la semana"
      descripcion={`Semana del ${rangoSemanaTexto(hoy)}. Hoy es ${fechaConDia(hoy)}.`}
    >
      <Tarjeta
        titulo="Estado del negocio"
        subtitulo={
          porAtender === 0
            ? "Todo en orden esta semana"
            : `${porAtender} ${porAtender === 1 ? "cosa necesita" : "cosas necesitan"} tu atención`
        }
      >
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          {luces.map((l) => (
            <div key={l.area} className="min-w-0">
              <p className="text-[12.5px] font-medium text-suave">{l.area}</p>
              <div className="mt-1.5">
                <Semaforo tono={l.tono}>{l.estado}</Semaforo>
              </div>
              <p className="mt-1 truncate text-[12px] text-suave" title={l.nota}>
                {l.nota}
              </p>
            </div>
          ))}
        </div>
      </Tarjeta>

      <Lecturas>
        <Indicador
          etiqueta="Leche acopiada"
          valor={litros(balance.litros_acopiados)}
          detalle={`Costo ${pesosCortos(balance.costo_leche)}`}
          tono="azul"
        />
        <Indicador
          etiqueta="Producción"
          valor={kilos(balance.kilos_producidos)}
          detalle={`${state.cuajadas.filter((c) => c.fecha >= balance.desde && c.fecha <= balance.hasta).length} cuajadas`}
          tono="ambar"
        />
        <Indicador
          etiqueta="Venta de la semana"
          valor={pesosCortos(balance.venta_total)}
          detalle={`En ruta ${pesosCortos(balance.venta_ruta)}, en changüí ${pesosCortos(balance.venta_changui)}`}
          tono="verde"
        />
        <Indicador
          etiqueta="Costo de lo vendido"
          valor={pesosCortos(balance.costo_vendido)}
          detalle={`Más ${pesosCortos(balance.gastos_operacion)} de gastos de ruta y nómina`}
        />
        <Indicador
          etiqueta="Utilidad estimada"
          valor={pesosCortos(balance.utilidad)}
          detalle={`Margen ${pct(balance.margen_pct)}`}
          tono={balance.utilidad >= 0 ? "verde" : "rojo"}
        />
      </Lecturas>

      {(alertasRend.length > 0 || faltantes.length > 0 || difCaja.length > 0 || despachoAbierto) && (
        <div className="grid gap-3 lg:grid-cols-2">
          {alertasRend.length > 0 && (
            <Aviso tono="rojo" titulo="Rendimiento bajo en la leche recibida">
              <ul className="space-y-1">
                {alertasRend.map((f) => (
                  <li key={f.proveedor_id}>
                    <strong>{nombreProveedor(state, f.proveedor_id)}</strong>: {numero2(f.rendimiento * 100)} kg
                    por 100 L ({pct(f.desviacion)} contra el promedio).{" "}
                    <Link className="underline" href="/calidad">
                      Ver detalle
                    </Link>
                  </li>
                ))}
              </ul>
            </Aviso>
          )}
          {faltantes.length > 0 && (
            <Aviso tono="ambar" titulo={`Falta producto para la ruta del ${diaTexto(proximoDia)}`}>
              <ul className="space-y-1">
                {faltantes.map((c) => (
                  <li key={c.producto_id}>
                    {nombreProducto(state, c.producto_id)}: faltan {kilos(c.faltante)} para cubrir el pedido.
                  </li>
                ))}
              </ul>
            </Aviso>
          )}
          {difCaja.length > 0 && (
            <Aviso tono="ambar" titulo="Diferencias de efectivo en ruta">
              <ul className="space-y-1">
                {difCaja.map((x) => (
                  <li key={x.despacho.id}>
                    Ruta del {diaTexto(x.despacho.dia)} {fechaConDia(x.despacho.fecha)} ({x.despacho.repartidor}):{" "}
                    {pesos(x.diferencia)}
                  </li>
                ))}
              </ul>
            </Aviso>
          )}
          {despachoAbierto && (
            <Aviso tono="azul" titulo="Hay una ruta abierta">
              Ruta del {diaTexto(despachoAbierto.dia)} del {fechaConDia(despachoAbierto.fecha)} con{" "}
              {despachoAbierto.repartidor}.{" "}
              <Link className="underline" href="/despacho">
                Cerrar y cuadrar
              </Link>
            </Aviso>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Tarjeta titulo="Venta por producto" subtitulo="Semana en curso, con margen sobre costo real">
          {porProducto.length === 0 ? (
            <Vacio>Sin ventas registradas esta semana.</Vacio>
          ) : (
            <Tabla>
              <thead>
                <tr>
                  <Th>Producto</Th>
                  <Th alineado="der">Cantidad</Th>
                  <Th alineado="der">Venta</Th>
                  <Th alineado="der">Margen</Th>
                  <Th></Th>
                </tr>
              </thead>
              <tbody>
                {porProducto.map((f) => (
                  <tr key={f.producto_id}>
                    <Td>{nombreProducto(state, f.producto_id)}</Td>
                    <Td alineado="der">{kilos(f.cantidad)}</Td>
                    <Td alineado="der" fuerte>
                      {pesosCortos(f.importe)}
                    </Td>
                    <Td alineado="der">
                      <Etiqueta tono={f.margen_pct >= 25 ? "verde" : f.margen_pct >= 10 ? "ambar" : "rojo"}>
                        {pct(f.margen_pct)}
                      </Etiqueta>
                    </Td>
                    <Td className="w-24">
                      <Barra valor={f.importe} max={maxVenta} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Tabla>
          )}
        </Tarjeta>

        <Tarjeta titulo="Existencia actual" subtitulo="Bodega y lo que va arriba de la camioneta">
          <Tabla>
            <thead>
              <tr>
                <Th>Producto</Th>
                <Th alineado="der">Bodega</Th>
                <Th alineado="der">En ruta</Th>
                <Th alineado="der">Precio lista</Th>
              </tr>
            </thead>
            <tbody>
              {state.productos.map((p) => (
                <tr key={p.id}>
                  <Td>{p.nombre}</Td>
                  <Td alineado="der" fuerte>
                    {p.unidad === "pieza"
                      ? `${numero2(bodega.get(p.id) ?? 0)} pz`
                      : kilos(bodega.get(p.id) ?? 0)}
                  </Td>
                  <Td alineado="der">{(ruta.get(p.id) ?? 0) > 0 ? numero2(ruta.get(p.id) ?? 0) : "—"}</Td>
                  <Td alineado="der">{pesos(p.precio_lista)}</Td>
                </tr>
              ))}
            </tbody>
          </Tabla>
        </Tarjeta>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Tarjeta
          titulo="Últimas cuajadas"
          subtitulo="Cada cuajada es un tambo: de ahí salen el rendimiento y el costo"
        >
          <Tabla>
            <thead>
              <tr>
                <Th>Folio</Th>
                <Th>Fecha</Th>
                <Th>Lechero</Th>
                <Th alineado="der">Litros</Th>
                <Th alineado="der">Kilos</Th>
                <Th alineado="der">kg/100 L</Th>
              </tr>
            </thead>
            <tbody>
              {ultimasCuajadas.map((c) => {
                const co = costearCuajada(c, state);
                return (
                  <tr key={c.id}>
                    <Td fuerte>{c.folio}</Td>
                    <Td>{fechaConDia(c.fecha)}</Td>
                    <Td>{nombreProveedor(state, c.proveedor_id)}</Td>
                    <Td alineado="der">{numero2(c.litros)}</Td>
                    <Td alineado="der">{numero2(co.kilos_totales)}</Td>
                    <Td alineado="der">
                      <Etiqueta tono={co.rendimiento * 100 < 10 ? "rojo" : "verde"}>
                        {numero2(co.rendimiento * 100)}
                      </Etiqueta>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Tabla>
        </Tarjeta>

        <Tarjeta
          titulo={`Próxima ruta del ${diaTexto(proximoDia)}`}
          subtitulo="Carga sugerida a partir de los pedidos de cada tienda"
          acciones={
            <Link href="/rutas" className="text-[13.5px] font-medium text-tinta underline underline-offset-2">
              Planear ruta
            </Link>
          }
        >
          {carga.length === 0 ? (
            <Vacio>No hay pedidos configurados para ese día.</Vacio>
          ) : (
            <Tabla>
              <thead>
                <tr>
                  <Th>Producto</Th>
                  <Th alineado="der">Pedido</Th>
                  <Th alineado="der">Subir</Th>
                  <Th alineado="der">En bodega</Th>
                </tr>
              </thead>
              <tbody>
                {carga.map((c) => (
                  <tr key={c.producto_id}>
                    <Td>{nombreProducto(state, c.producto_id)}</Td>
                    <Td alineado="der">{numero2(c.pedido)}</Td>
                    <Td alineado="der" fuerte>
                      {numero2(c.sugerido)}
                    </Td>
                    <Td alineado="der">
                      <span className={c.faltante > 0 ? "text-rojo font-semibold" : ""}>
                        {numero2(c.disponible)}
                      </span>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Tabla>
          )}
        </Tarjeta>
      </div>
    </Pagina>
  );
}
