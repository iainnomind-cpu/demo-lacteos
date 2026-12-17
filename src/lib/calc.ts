// Reglas de negocio y calculos del sistema.
// Aqui vive lo que hace al ERP "a la medida": el costeo por cuajada y el
// rendimiento por tambo que delata la leche aguada.

import { enRango, finSemana, inicioSemana } from "./dates";
import type {
  Cuajada,
  DataState,
  DiaRuta,
  ID,
  Movimiento,
  Producto,
  Venta,
  VentaLinea,
} from "./types";

export const r2 = (n: number) => Math.round(n * 100) / 100;
export const r1 = (n: number) => Math.round(n * 10) / 10;

/** Cantidad de una linea de venta expresada en la unidad base del producto. */
export function cantidadBase(linea: VentaLinea): number {
  return linea.unidad === "g" ? linea.cantidad / 1000 : linea.cantidad;
}

// ---------------------------------------------------------------- costeo

export interface CosteoLinea {
  producto_id: ID;
  kilos: number;
  costo_unitario: number;
  costo_total: number;
}

export interface CosteoCuajada {
  costo_leche: number;
  costo_insumos: number;
  costo_total: number;
  kilos_totales: number;
  rendimiento: number; // kg obtenidos por litro
  peso_ponderado: number;
  costo_por_peso: number;
  lineas: CosteoLinea[];
}

/**
 * Reparte el costo de la cuajada entre sus coproductos usando el peso de
 * costeo de cada producto (el asadero absorbe mas costo que el requeson,
 * que es subproducto).
 */
export function costearCuajada(cuajada: Cuajada, state: DataState): CosteoCuajada {
  const prov = state.proveedores.find((p) => p.id === cuajada.proveedor_id);
  const precioLitro = prov?.precio_litro ?? 0;
  const costo_leche = r2(cuajada.litros * precioLitro);
  const costo_total = r2(costo_leche + cuajada.insumos_costo);

  const conPeso = cuajada.productos.map((l) => {
    const prod = state.productos.find((p) => p.id === l.producto_id);
    return { ...l, peso: l.kilos * (prod?.peso_costeo ?? 1) };
  });
  const peso_ponderado = conPeso.reduce((s, l) => s + l.peso, 0);
  const costo_por_peso = peso_ponderado > 0 ? costo_total / peso_ponderado : 0;

  const lineas: CosteoLinea[] = conPeso.map((l) => {
    const costo_total_linea = r2(l.peso * costo_por_peso);
    return {
      producto_id: l.producto_id,
      kilos: l.kilos,
      costo_unitario: l.kilos > 0 ? r2(costo_total_linea / l.kilos) : 0,
      costo_total: costo_total_linea,
    };
  });

  const kilos_totales = r1(cuajada.productos.reduce((s, l) => s + l.kilos, 0));

  return {
    costo_leche,
    costo_insumos: cuajada.insumos_costo,
    costo_total,
    kilos_totales,
    rendimiento: cuajada.litros > 0 ? kilos_totales / cuajada.litros : 0,
    peso_ponderado: r2(peso_ponderado),
    costo_por_peso: r2(costo_por_peso),
    lineas,
  };
}

/** Costo promedio ponderado por kilo de cada producto, segun lo producido. */
export function costoPromedioPorProducto(state: DataState, desde?: string, hasta?: string): Map<ID, number> {
  const kilos = new Map<ID, number>();
  const costo = new Map<ID, number>();
  for (const c of state.cuajadas) {
    if (desde && hasta && !enRango(c.fecha, desde, hasta)) continue;
    for (const l of costearCuajada(c, state).lineas) {
      kilos.set(l.producto_id, (kilos.get(l.producto_id) ?? 0) + l.kilos);
      costo.set(l.producto_id, (costo.get(l.producto_id) ?? 0) + l.costo_total);
    }
  }
  const out = new Map<ID, number>();
  for (const [id, k] of kilos) {
    if (k > 0) out.set(id, r2((costo.get(id) ?? 0) / k));
  }
  return out;
}

// ------------------------------------------------- rendimiento / calidad

export interface RendimientoProveedor {
  proveedor_id: ID;
  cuajadas: number;
  litros: number;
  kilos: number;
  rendimiento: number;
  desviacion: number; // % contra el promedio general
  alerta: boolean;
}

/** Umbral por debajo del cual se considera rendimiento sospechoso. */
export const UMBRAL_DESVIACION = -8; // %

export function rendimientoPorProveedor(state: DataState, desde?: string, hasta?: string): {
  general: number;
  filas: RendimientoProveedor[];
} {
  const acc = new Map<ID, { litros: number; kilos: number; n: number }>();
  for (const c of state.cuajadas) {
    if (desde && hasta && !enRango(c.fecha, desde, hasta)) continue;
    const kilos = c.productos.reduce((s, l) => s + l.kilos, 0);
    const a = acc.get(c.proveedor_id) ?? { litros: 0, kilos: 0, n: 0 };
    a.litros += c.litros;
    a.kilos += kilos;
    a.n += 1;
    acc.set(c.proveedor_id, a);
  }
  const litrosTot = [...acc.values()].reduce((s, a) => s + a.litros, 0);
  const kilosTot = [...acc.values()].reduce((s, a) => s + a.kilos, 0);
  const general = litrosTot > 0 ? kilosTot / litrosTot : 0;

  const filas: RendimientoProveedor[] = [...acc.entries()].map(([proveedor_id, a]) => {
    const rend = a.litros > 0 ? a.kilos / a.litros : 0;
    const desviacion = general > 0 ? ((rend - general) / general) * 100 : 0;
    return {
      proveedor_id,
      cuajadas: a.n,
      litros: r1(a.litros),
      kilos: r1(a.kilos),
      rendimiento: rend,
      desviacion: r1(desviacion),
      alerta: desviacion <= UMBRAL_DESVIACION,
    };
  });
  filas.sort((x, y) => x.desviacion - y.desviacion);
  return { general, filas };
}

// ------------------------------------------------------------- inventario

const SIGNO: Record<Movimiento["tipo"], number> = {
  produccion: 1,
  retorno: 1,
  ajuste: 1,
  carga: -1,
  merma: -1,
  venta_changui: -1,
};

/** Existencia en bodega por producto, derivada del kardex. */
export function stockBodega(state: DataState, hasta?: string): Map<ID, number> {
  const out = new Map<ID, number>();
  for (const m of state.movimientos) {
    if (hasta && m.fecha > hasta) continue;
    out.set(m.producto_id, r1((out.get(m.producto_id) ?? 0) + SIGNO[m.tipo] * m.cantidad));
  }
  return out;
}

/** Existencia arriba de la camioneta, solo de despachos abiertos. */
export function stockEnRuta(state: DataState): Map<ID, number> {
  const out = new Map<ID, number>();
  for (const d of state.despachos) {
    if (d.estado === "cerrado") continue;
    const vendido = new Map<ID, number>();
    for (const v of state.ventas.filter((v) => v.despacho_id === d.id)) {
      for (const l of v.lineas) {
        vendido.set(l.producto_id, (vendido.get(l.producto_id) ?? 0) + cantidadBase(l));
      }
    }
    for (const l of d.lineas) {
      const restante = l.cargado - (vendido.get(l.producto_id) ?? 0) - l.retornado - l.merma;
      out.set(l.producto_id, r1((out.get(l.producto_id) ?? 0) + Math.max(0, restante)));
    }
  }
  return out;
}

// -------------------------------------------------------------- comercial

/** Precio que debe cobrar el repartidor: especial del cliente o de lista. */
export function precioEfectivo(state: DataState, cliente_id: ID | null, producto_id: ID): number {
  if (cliente_id) {
    const esp = state.precios_cliente.find(
      (p) => p.cliente_id === cliente_id && p.producto_id === producto_id,
    );
    if (esp) return esp.precio;
  }
  return state.productos.find((p) => p.id === producto_id)?.precio_lista ?? 0;
}

export interface LineaPedido {
  cliente_id: ID;
  producto_id: ID;
  cantidad: number;
  precio: number;
  importe: number;
}

/** Pedidos del dia de ruta, generados de las plantillas recurrentes. */
export function pedidosDelDia(state: DataState, dia: DiaRuta): LineaPedido[] {
  return state.pedidos_recurrentes
    .filter((p) => p.dia === dia)
    .map((p) => {
      const precio = precioEfectivo(state, p.cliente_id, p.producto_id);
      return {
        cliente_id: p.cliente_id,
        producto_id: p.producto_id,
        cantidad: p.cantidad,
        precio,
        importe: r2(p.cantidad * precio),
      };
    });
}

export interface CargaSugerida {
  producto_id: ID;
  pedido: number;
  sugerido: number;
  disponible: number;
  faltante: number;
}

/** Cuanto subir a la camioneta: pedido del dia + 10% de reserva. */
export function cargaSugerida(state: DataState, dia: DiaRuta): CargaSugerida[] {
  const bodega = stockBodega(state);
  const porProducto = new Map<ID, number>();
  for (const p of pedidosDelDia(state, dia)) {
    porProducto.set(p.producto_id, (porProducto.get(p.producto_id) ?? 0) + p.cantidad);
  }
  return [...porProducto.entries()]
    .map(([producto_id, pedido]) => {
      const sugerido = Math.ceil(pedido * 1.1);
      const disponible = r1(bodega.get(producto_id) ?? 0);
      return {
        producto_id,
        pedido,
        sugerido,
        disponible,
        faltante: r1(Math.max(0, sugerido - disponible)),
      };
    })
    .sort((a, b) => b.pedido - a.pedido);
}

// ---------------------------------------------------------------- reportes

export interface FilaVentaProducto {
  producto_id: ID;
  cantidad: number;
  importe: number;
  costo: number;
  margen: number;
  margen_pct: number;
}

export function ventasPorProducto(state: DataState, desde: string, hasta: string): FilaVentaProducto[] {
  const costos = costoPromedioPorProducto(state);
  const acc = new Map<ID, { cantidad: number; importe: number }>();
  for (const v of state.ventas) {
    if (!enRango(v.fecha, desde, hasta)) continue;
    for (const l of v.lineas) {
      const a = acc.get(l.producto_id) ?? { cantidad: 0, importe: 0 };
      a.cantidad += cantidadBase(l);
      a.importe += l.importe;
      acc.set(l.producto_id, a);
    }
  }
  return [...acc.entries()]
    .map(([producto_id, a]) => {
      const costo = r2((costos.get(producto_id) ?? 0) * a.cantidad);
      const importe = r2(a.importe);
      const margen = r2(importe - costo);
      return {
        producto_id,
        cantidad: r1(a.cantidad),
        importe,
        costo,
        margen,
        margen_pct: importe > 0 ? r1((margen / importe) * 100) : 0,
      };
    })
    .sort((a, b) => b.importe - a.importe);
}

export interface FilaVentaCliente {
  cliente_id: ID | null;
  nombre: string;
  tickets: number;
  importe: number;
}

export function ventasPorCliente(state: DataState, desde: string, hasta: string): FilaVentaCliente[] {
  const acc = new Map<string, FilaVentaCliente>();
  for (const v of state.ventas) {
    if (!enRango(v.fecha, desde, hasta)) continue;
    const key = v.cliente_id ?? "changui";
    const nombre = v.cliente_id
      ? state.clientes.find((c) => c.id === v.cliente_id)?.nombre ?? "Cliente"
      : "Changüí (público)";
    const a = acc.get(key) ?? { cliente_id: v.cliente_id, nombre, tickets: 0, importe: 0 };
    a.tickets += 1;
    a.importe = r2(a.importe + v.total);
    acc.set(key, a);
  }
  return [...acc.values()].sort((a, b) => b.importe - a.importe);
}

export interface BalanceSemanal {
  desde: string;
  hasta: string;
  litros_acopiados: number;
  /** Compra de leche de la semana: es flujo de efectivo, no costo del vendido. */
  costo_leche: number;
  kilos_producidos: number;
  venta_total: number;
  venta_ruta: number;
  venta_changui: number;
  /** Costo real de lo que se vendio (leche + insumos ya repartidos por cuajada). */
  costo_vendido: number;
  /** Gastos que no entran al costo del producto (ruta, nomina, servicios...). */
  gastos_operacion: number;
  /** Gastos que ya se cargaron a las cuajadas (insumos, empaque, leche). */
  gastos_en_producto: number;
  costo_total: number;
  utilidad: number;
  margen_pct: number;
  merma_kg: number;
}

/**
 * Categorias de gasto que ya vienen incluidas en el costo de la cuajada y por
 * lo tanto no se vuelven a restar en el estado de resultados.
 */
const GASTOS_YA_EN_PRODUCTO: ReadonlySet<string> = new Set(["leche", "insumos", "empaque"]);

export function balanceSemanal(state: DataState, fechaRef: string): BalanceSemanal {
  const desde = inicioSemana(fechaRef);
  const hasta = finSemana(fechaRef);

  const entregas = state.entregas.filter((e) => enRango(e.fecha, desde, hasta));
  const litros_acopiados = r1(entregas.reduce((s, e) => s + e.litros, 0));
  const costo_leche = r2(entregas.reduce((s, e) => s + e.litros * e.precio_litro, 0));

  const kilos_producidos = r1(
    state.cuajadas
      .filter((c) => enRango(c.fecha, desde, hasta))
      .reduce((s, c) => s + c.productos.reduce((t, l) => t + l.kilos, 0), 0),
  );

  const ventasSem = state.ventas.filter((v) => enRango(v.fecha, desde, hasta));
  const venta_total = r2(ventasSem.reduce((s, v) => s + v.total, 0));
  const venta_ruta = r2(ventasSem.filter((v) => v.canal === "ruta").reduce((s, v) => s + v.total, 0));
  const venta_changui = r2(venta_total - venta_ruta);

  const gastosSem = state.gastos.filter((g) => enRango(g.fecha, desde, hasta));
  const gastos_operacion = r2(
    gastosSem.filter((g) => !GASTOS_YA_EN_PRODUCTO.has(g.categoria)).reduce((s, g) => s + g.monto, 0),
  );
  const gastos_en_producto = r2(
    gastosSem.filter((g) => GASTOS_YA_EN_PRODUCTO.has(g.categoria)).reduce((s, g) => s + g.monto, 0),
  );

  const costo_vendido = r2(
    ventasPorProducto(state, desde, hasta).reduce((s, f) => s + f.costo, 0),
  );

  const merma_kg = r1(
    state.movimientos
      .filter((m) => m.tipo === "merma" && enRango(m.fecha, desde, hasta))
      .reduce((s, m) => s + m.cantidad, 0),
  );

  const costo_total = r2(costo_vendido + gastos_operacion);
  const utilidad = r2(venta_total - costo_total);

  return {
    desde,
    hasta,
    litros_acopiados,
    costo_leche,
    kilos_producidos,
    venta_total,
    venta_ruta,
    venta_changui,
    costo_vendido,
    gastos_operacion,
    gastos_en_producto,
    costo_total,
    utilidad,
    margen_pct: venta_total > 0 ? r1((utilidad / venta_total) * 100) : 0,
  merma_kg,
  };
}

export interface LiquidacionProveedor {
  proveedor_id: ID;
  entregas: number;
  litros: number;
  importe: number;
  pagada: boolean;
  por_dia: { fecha: string; litros: number }[];
}

/** Liquidacion semanal de leche, que es como se paga a los lecheros. */
export function liquidacionSemana(state: DataState, fechaRef: string): {
  desde: string;
  hasta: string;
  filas: LiquidacionProveedor[];
  total: number;
} {
  const desde = inicioSemana(fechaRef);
  const hasta = finSemana(fechaRef);
  const filas: LiquidacionProveedor[] = state.proveedores.map((p) => {
    const es = state.entregas.filter((e) => e.proveedor_id === p.id && enRango(e.fecha, desde, hasta));
    return {
      proveedor_id: p.id,
      entregas: es.length,
      litros: r1(es.reduce((s, e) => s + e.litros, 0)),
      importe: r2(es.reduce((s, e) => s + e.litros * e.precio_litro, 0)),
      pagada: es.length > 0 && es.every((e) => e.pagada),
      por_dia: es
        .map((e) => ({ fecha: e.fecha, litros: e.litros }))
        .sort((a, b) => a.fecha.localeCompare(b.fecha)),
    };
  });
  return { desde, hasta, filas, total: r2(filas.reduce((s, f) => s + f.importe, 0)) };
}

/** Cuadre de caja de un despacho: lo vendido contra lo contado. */
export function cuadreDespacho(state: DataState, despacho_id: ID) {
  const ventas = state.ventas.filter((v) => v.despacho_id === despacho_id);
  const esperado = r2(ventas.reduce((s, v) => s + v.total, 0));
  const d = state.despachos.find((x) => x.id === despacho_id);
  const contado = d?.efectivo_contado ?? null;
  return {
    tickets: ventas.length,
    esperado,
    contado,
    diferencia: contado === null ? null : r2(contado - esperado),
  };
}

export function nombreProducto(state: DataState, id: ID): string {
  return state.productos.find((p) => p.id === id)?.nombre ?? id;
}

export function producto(state: DataState, id: ID): Producto | undefined {
  return state.productos.find((p) => p.id === id);
}

export function nombreProveedor(state: DataState, id: ID): string {
  return state.proveedores.find((p) => p.id === id)?.nombre ?? id;
}

export function nombreCliente(state: DataState, id: ID | null): string {
  if (!id) return "Changüí (público)";
  return state.clientes.find((c) => c.id === id)?.nombre ?? id;
}

export function totalVenta(lineas: VentaLinea[]): number {
  return r2(lineas.reduce((s, l) => s + l.importe, 0));
}

export function ventasDeRuta(state: DataState, despacho_id: ID): Venta[] {
  return state.ventas.filter((v) => v.despacho_id === despacho_id);
}
