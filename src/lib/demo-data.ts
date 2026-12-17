// Datos semilla del MODO DEMO.
// Reproducen una operacion realista de Itzania Lacteos en las ultimas 3 semanas:
// acopio diario de leche, cuajadas por tambo, dos rutas por semana (martes y
// sabado), venta a granel en el changui y gastos de operacion.
//
// Todo se genera en un solo recorrido cronologico, de modo que el inventario
// siempre cuadra: no se carga a la camioneta mas de lo que hay en bodega.

import { addDays, fromISO, hoyISO, inicioSemana, toISO } from "./dates";
import type {
  Cliente,
  Cuajada,
  DataState,
  Despacho,
  EntregaLeche,
  Gasto,
  Movimiento,
  PedidoRecurrente,
  PrecioCliente,
  Producto,
  Proveedor,
  Venta,
  VentaLinea,
} from "./types";

/** Generador pseudoaleatorio determinista: la demo siempre se ve igual. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export const PRODUCTOS: Producto[] = [
  { id: "p-asadero", nombre: "Queso asadero", unidad: "kg", precio_lista: 165, peso_costeo: 1, granel: false, vida_dias: 20, activo: true },
  { id: "p-fresco", nombre: "Queso fresco", unidad: "kg", precio_lista: 125, peso_costeo: 0.9, granel: false, vida_dias: 10, activo: true },
  { id: "p-cotija", nombre: "Queso cotija", unidad: "kg", precio_lista: 195, peso_costeo: 1.2, granel: false, vida_dias: 60, activo: true },
  { id: "p-crema", nombre: "Crema", unidad: "kg", precio_lista: 115, peso_costeo: 0.7, granel: false, vida_dias: 12, activo: true },
  { id: "p-jocoque", nombre: "Jocoque", unidad: "kg", precio_lista: 95, peso_costeo: 0.5, granel: false, vida_dias: 15, activo: true },
  { id: "p-requeson", nombre: "Requesón", unidad: "kg", precio_lista: 75, peso_costeo: 0.35, granel: false, vida_dias: 7, activo: true },
  { id: "p-horneado", nombre: "Queso horneado", unidad: "pieza", precio_lista: 160, peso_costeo: 1, granel: true, vida_dias: 20, activo: true },
];

export const PROVEEDORES: Proveedor[] = [
  { id: "v-miriam", nombre: "Miriam del Toro", rancho: "Rancho El Sauz", telefono: "358 112 4455", precio_litro: 10.5, activo: true },
  { id: "v-edgar", nombre: "Edgar García", rancho: "La Ladera", telefono: "358 118 9021", precio_litro: 10.8, activo: true },
  { id: "v-julian", nombre: "Julián Ceja", rancho: "El Tepame", telefono: "358 105 3377", precio_litro: 10.2, activo: true },
  { id: "v-lucia", nombre: "Lucía Barajas", rancho: "Puerta del Monte", telefono: "358 133 7788", precio_litro: 11, activo: true },
];

export const CLIENTES: Cliente[] = [
  { id: "c-garita", nombre: "Abarrotes La Garita", contacto: "Doña Carmen", direccion: "Carr. a Zapotlán 14, La Garita", poblacion: "Tamazula", telefono: "358 110 2244", lat: 19.6812, lng: -103.2461, dias: ["martes", "sabado"], orden: 1, saldo: 0, activo: true },
  { id: "c-santafe", nombre: "Cremería Santa Fe", contacto: "José Luis Ramos", direccion: "Portal Morelos 8, centro", poblacion: "Tamazula", telefono: "358 114 7781", lat: 19.6751, lng: -103.2522, dias: ["martes", "sabado"], orden: 2, saldo: 0, activo: true },
  { id: "c-donbeto", nombre: "Tienda Don Beto", contacto: "Alberto Núñez", direccion: "Hidalgo 203, col. Centro", poblacion: "Tamazula", telefono: "358 119 3310", lat: 19.6726, lng: -103.2487, dias: ["sabado"], orden: 3, saldo: 0, activo: true },
  { id: "c-puente", nombre: "Mini Súper El Puente", contacto: "Silvia Cárdenas", direccion: "Av. Juárez s/n, junto al puente", poblacion: "Tamazula", telefono: "358 112 8890", lat: 19.6698, lng: -103.2559, dias: ["martes", "sabado"], orden: 4, saldo: 0, nota: "Precio preferente por volumen", activo: true },
  { id: "c-lupita", nombre: "Abarrotes Lupita", contacto: "Guadalupe Mora", direccion: "Camino al Rodeo 6", poblacion: "Contla", telefono: "358 136 2017", lat: 19.6554, lng: -103.2698, dias: ["sabado"], orden: 5, saldo: 0, activo: true },
  { id: "c-vega", nombre: "Cremería La Vega", contacto: "Martín Vega", direccion: "Independencia 41", poblacion: "Vista Hermosa", telefono: "358 141 5503", lat: 19.6459, lng: -103.2301, dias: ["sabado"], orden: 6, saldo: 0, activo: true },
  { id: "c-mercado", nombre: "Local 12 Mercado Municipal", contacto: "Rosa Elena", direccion: "Mercado Municipal, local 12", poblacion: "Tamazula", telefono: "358 117 6642", lat: 19.6743, lng: -103.2505, dias: ["martes"], orden: 7, saldo: 0, activo: true },
  { id: "c-tepames", nombre: "Tienda Los Tepames", contacto: "Nicolás Fajardo", direccion: "Carretera a Teocuitatlán km 4", poblacion: "Los Tepames", telefono: "358 150 9988", lat: 19.6921, lng: -103.2214, dias: ["sabado"], orden: 8, saldo: 0, activo: true },
];

export const PRECIOS_CLIENTE: PrecioCliente[] = [
  { id: "pc-1", cliente_id: "c-puente", producto_id: "p-asadero", precio: 155 },
  { id: "pc-2", cliente_id: "c-puente", producto_id: "p-fresco", precio: 118 },
  { id: "pc-3", cliente_id: "c-santafe", producto_id: "p-asadero", precio: 158 },
  { id: "pc-4", cliente_id: "c-santafe", producto_id: "p-cotija", precio: 188 },
  { id: "pc-5", cliente_id: "c-garita", producto_id: "p-asadero", precio: 160 },
  { id: "pc-6", cliente_id: "c-vega", producto_id: "p-requeson", precio: 70 },
];

export const PEDIDOS_RECURRENTES: PedidoRecurrente[] = [
  { id: "pr-1", cliente_id: "c-garita", producto_id: "p-asadero", cantidad: 10, dia: "sabado" },
  { id: "pr-2", cliente_id: "c-garita", producto_id: "p-fresco", cantidad: 6, dia: "sabado" },
  { id: "pr-3", cliente_id: "c-garita", producto_id: "p-asadero", cantidad: 5, dia: "martes" },
  { id: "pr-4", cliente_id: "c-santafe", producto_id: "p-asadero", cantidad: 12, dia: "sabado" },
  { id: "pr-5", cliente_id: "c-santafe", producto_id: "p-cotija", cantidad: 4, dia: "sabado" },
  { id: "pr-6", cliente_id: "c-santafe", producto_id: "p-crema", cantidad: 5, dia: "martes" },
  { id: "pr-7", cliente_id: "c-donbeto", producto_id: "p-fresco", cantidad: 8, dia: "sabado" },
  { id: "pr-8", cliente_id: "c-donbeto", producto_id: "p-requeson", cantidad: 4, dia: "sabado" },
  { id: "pr-9", cliente_id: "c-puente", producto_id: "p-asadero", cantidad: 15, dia: "sabado" },
  { id: "pr-10", cliente_id: "c-puente", producto_id: "p-fresco", cantidad: 10, dia: "sabado" },
  { id: "pr-11", cliente_id: "c-puente", producto_id: "p-asadero", cantidad: 8, dia: "martes" },
  { id: "pr-12", cliente_id: "c-lupita", producto_id: "p-fresco", cantidad: 5, dia: "sabado" },
  { id: "pr-13", cliente_id: "c-lupita", producto_id: "p-jocoque", cantidad: 3, dia: "sabado" },
  { id: "pr-14", cliente_id: "c-vega", producto_id: "p-cotija", cantidad: 3, dia: "sabado" },
  { id: "pr-15", cliente_id: "c-vega", producto_id: "p-requeson", cantidad: 5, dia: "sabado" },
  { id: "pr-16", cliente_id: "c-mercado", producto_id: "p-asadero", cantidad: 6, dia: "martes" },
  { id: "pr-17", cliente_id: "c-mercado", producto_id: "p-jocoque", cantidad: 4, dia: "martes" },
  { id: "pr-18", cliente_id: "c-tepames", producto_id: "p-horneado", cantidad: 6, dia: "sabado" },
  { id: "pr-19", cliente_id: "c-tepames", producto_id: "p-fresco", cantidad: 4, dia: "sabado" },
  { id: "pr-20", cliente_id: "c-garita", producto_id: "p-horneado", cantidad: 4, dia: "sabado" },
];

type PerfilCuajada = { tipo: string; rinde: { producto_id: string; por_litro: number }[] };

/** Lo que sale de un tambo segun el queso que se vaya a hacer. */
const PERFILES: PerfilCuajada[] = [
  {
    tipo: "asadero",
    rinde: [
      { producto_id: "p-asadero", por_litro: 0.1 },
      { producto_id: "p-requeson", por_litro: 0.02 },
      { producto_id: "p-crema", por_litro: 0.015 },
    ],
  },
  {
    tipo: "fresco",
    rinde: [
      { producto_id: "p-fresco", por_litro: 0.112 },
      { producto_id: "p-requeson", por_litro: 0.018 },
    ],
  },
  {
    tipo: "cotija",
    rinde: [
      { producto_id: "p-cotija", por_litro: 0.082 },
      { producto_id: "p-requeson", por_litro: 0.015 },
      { producto_id: "p-jocoque", por_litro: 0.016 },
    ],
  },
  {
    tipo: "horneado",
    rinde: [
      { producto_id: "p-horneado", por_litro: 0.1 },
      { producto_id: "p-crema", por_litro: 0.012 },
    ],
  },
];

const r2 = (n: number) => Math.round(n * 100) / 100;
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Demanda semanal por producto, según los pedidos fijos de las tiendas. */
function demandaSemanal(): Map<string, number> {
  const m = new Map<string, number>();
  for (const p of PEDIDOS_RECURRENTES) {
    m.set(p.producto_id, (m.get(p.producto_id) ?? 0) + p.cantidad);
  }
  return m;
}

export function construirSemilla(): DataState {
  const rand = rng(20261201);
  const hoy = hoyISO();
  const desde = addDays(inicioSemana(hoy), -14); // tres semanas de historia

  const entregas: EntregaLeche[] = [];
  const cuajadas: Cuajada[] = [];
  const movimientos: Movimiento[] = [];
  const despachos: Despacho[] = [];
  const ventas: Venta[] = [];
  const gastos: Gasto[] = [];

  let folioCuajada = 1;
  let folioVenta = 1;

  const demanda = demandaSemanal();
  /** Existencia en bodega, que se va moviendo dia con dia. */
  const stock = new Map<string, number>();
  const mueve = (id: string, delta: number) => stock.set(id, r1((stock.get(id) ?? 0) + delta));

  // Inventario inicial: lo que ya habia en camara al arrancar el sistema.
  for (const [producto_id, cant] of demanda) {
    const inicial = r1(cant * 0.6);
    mueve(producto_id, inicial);
    movimientos.push({
      id: `m-ini-${producto_id}`,
      fecha: desde,
      producto_id,
      tipo: "ajuste",
      cantidad: inicial,
      referencia: "Inventario inicial al arrancar el sistema",
    });
  }

  const plantillaGastos: { categoria: Gasto["categoria"]; concepto: string; monto: number; dow: number }[] = [
    { categoria: "insumos", concepto: "Cuajo y sal", monto: 650, dow: 1 },
    { categoria: "empaque", concepto: "Bolsa y etiqueta", monto: 480, dow: 3 },
    { categoria: "combustible", concepto: "Gasolina ruta", monto: 400, dow: 2 },
    { categoria: "combustible", concepto: "Gasolina ruta", monto: 550, dow: 6 },
    { categoria: "servicios", concepto: "Gas estacionario", monto: 600, dow: 4 },
    { categoria: "nomina", concepto: "Ayudante de producción", monto: 1200, dow: 6 },
    { categoria: "mantenimiento", concepto: "Servicio a la camioneta", monto: 1200, dow: 5 },
  ];
  let gi = 1;

  // ---- Un solo recorrido cronologico: acopio, produccion, ruta y gastos ----
  let fecha = desde;
  while (fecha <= hoy) {
    const dow = fromISO(fecha).getDay();

    // 1. Entrega diaria de cada lechero.
    for (const prov of PROVEEDORES) {
      const base =
        prov.id === "v-miriam" ? 52 : prov.id === "v-edgar" ? 44 : prov.id === "v-julian" ? 38 : 30;
      const lts = r1(base * (0.9 + rand() * 0.2));
      entregas.push({
        id: `e-${prov.id}-${fecha}`,
        proveedor_id: prov.id,
        fecha,
        litros: lts,
        precio_litro: prov.precio_litro,
        tambos: Math.max(1, Math.round(lts / 100)),
        pagada: fecha < inicioSemana(hoy),
      });
    }

    // 2. Cuajadas del dia. No se cuaja el domingo.
    if (dow !== 0) {
      const cuantas = 1; // un tambo por dia, acorde al acopio real
      for (let k = 0; k < cuantas; k++) {
        const prov = PROVEEDORES[Math.floor(rand() * PROVEEDORES.length)];

        // Se cuaja lo que hace falta: gana el perfil cuyo producto principal
        // tiene la menor cobertura contra la demanda semanal.
        const cobertura = (p: PerfilCuajada) => {
          const principal = p.rinde[0].producto_id;
          return (stock.get(principal) ?? 0) / Math.max(1, demanda.get(principal) ?? 1);
        };
        const perfil = [...PERFILES].sort((a, b) => cobertura(a) - cobertura(b))[0];

        const lts = r1(160 + rand() * 45);
        // Julián entrega leche aguada en algunas fechas: rinde por debajo.
        const castigo = prov.id === "v-julian" && rand() < 0.5 ? 0.78 : 1;
        const factor = castigo * (0.96 + rand() * 0.08);
        const cuajada: Cuajada = {
          id: `cj-${folioCuajada}`,
          folio: `CJ-${`${folioCuajada}`.padStart(4, "0")}`,
          fecha,
          proveedor_id: prov.id,
          litros: lts,
          insumos_costo: r2(150 + rand() * 90),
          productos: perfil.rinde.map((x) => ({
            producto_id: x.producto_id,
            kilos:
              x.producto_id === "p-horneado"
                ? Math.round(lts * x.por_litro * factor)
                : r1(lts * x.por_litro * factor),
          })),
          nota: castigo < 1 ? "Tambo salió bajo de rendimiento" : undefined,
        };
        cuajadas.push(cuajada);
        folioCuajada++;
        for (const linea of cuajada.productos) {
          mueve(linea.producto_id, linea.kilos);
          movimientos.push({
            id: `m-prod-${cuajada.id}-${linea.producto_id}`,
            fecha,
            producto_id: linea.producto_id,
            tipo: "produccion",
            cantidad: linea.kilos,
            referencia: cuajada.folio,
          });
        }
      }
    }

    // 3. Ruta: martes y sabado.
    if (dow === 2 || dow === 6) {
      const dia: "martes" | "sabado" = dow === 2 ? "martes" : "sabado";
      const clientesDia = CLIENTES.filter((c) => c.dias.includes(dia)).sort((a, b) => a.orden - b.orden);
      const pedidos = PEDIDOS_RECURRENTES.filter((p) => p.dia === dia);

      // Carga: pedido del día más 10% de reserva, limitada por la existencia.
      const pedidoPorProducto = new Map<string, number>();
      for (const p of pedidos) {
        pedidoPorProducto.set(p.producto_id, (pedidoPorProducto.get(p.producto_id) ?? 0) + p.cantidad);
      }
      const lineas = [...pedidoPorProducto.entries()].map(([producto_id, cant]) => ({
        producto_id,
        cargado: Math.max(0, Math.min(Math.ceil(cant * 1.1), Math.floor(stock.get(producto_id) ?? 0))),
        retornado: 0,
        merma: 0,
      }));

      const despacho: Despacho = {
        id: `d-${fecha}`,
        fecha,
        dia,
        repartidor: dia === "martes" ? "Ramón" : "Ramón y Adriana",
        estado: "cerrado",
        lineas,
        efectivo_contado: 0,
      };

      // Lo cargado sale de bodega.
      for (const l of lineas) {
        if (l.cargado <= 0) continue;
        mueve(l.producto_id, -l.cargado);
        movimientos.push({
          id: `m-carga-${despacho.id}-${l.producto_id}`,
          fecha,
          producto_id: l.producto_id,
          tipo: "carga",
          cantidad: l.cargado,
          referencia: `Carga ruta ${dia} ${fecha}`,
        });
      }

      // Venta tienda por tienda, nunca arriba de lo que va en la camioneta.
      const disponibleRuta = new Map(lineas.map((l) => [l.producto_id, l.cargado]));
      let totalRuta = 0;
      for (const cliente of clientesDia) {
        const suyos = pedidos.filter((p) => p.cliente_id === cliente.id);
        if (suyos.length === 0) continue;
        const vlineas: VentaLinea[] = [];
        for (const p of suyos) {
          const prod = PRODUCTOS.find((x) => x.id === p.producto_id)!;
          const especial = PRECIOS_CLIENTE.find(
            (pc) => pc.cliente_id === cliente.id && pc.producto_id === p.producto_id,
          );
          const precio = especial ? especial.precio : prod.precio_lista;
          const ajuste = rand() < 0.25 ? -1 : 0; // a veces piden un poco menos
          const cantidad = Math.max(
            0,
            Math.min(p.cantidad + ajuste, disponibleRuta.get(p.producto_id) ?? 0),
          );
          if (cantidad <= 0) continue;
          disponibleRuta.set(p.producto_id, r1((disponibleRuta.get(p.producto_id) ?? 0) - cantidad));
          vlineas.push({
            producto_id: p.producto_id,
            cantidad,
            unidad: prod.unidad,
            precio_unitario: precio,
            importe: r2(cantidad * precio),
          });
        }
        if (vlineas.length === 0) continue;
        const total = r2(vlineas.reduce((s, l) => s + l.importe, 0));
        totalRuta += total;
        ventas.push({
          id: `vt-${folioVenta}`,
          folio: `T-${`${folioVenta}`.padStart(5, "0")}`,
          fecha,
          hora: `${8 + clientesDia.indexOf(cliente)}:${`${(cliente.orden * 7) % 60}`.padStart(2, "0")}`,
          canal: "ruta",
          despacho_id: despacho.id,
          cliente_id: cliente.id,
          lineas: vlineas,
          total,
          pagado: total,
        });
        folioVenta++;
      }

      // Retorno y merma de lo que no se vendio.
      for (const l of despacho.lineas) {
        const sobrante = r1(disponibleRuta.get(l.producto_id) ?? 0);
        const prod = PRODUCTOS.find((x) => x.id === l.producto_id)!;
        const merma = prod.vida_dias <= 10 && sobrante >= 2 ? 1 : 0;
        l.retornado = r1(sobrante - merma);
        l.merma = merma;
        if (l.retornado > 0) {
          mueve(l.producto_id, l.retornado);
          movimientos.push({
            id: `m-ret-${despacho.id}-${l.producto_id}`,
            fecha,
            producto_id: l.producto_id,
            tipo: "retorno",
            cantidad: l.retornado,
            referencia: `Retorno ruta ${fecha}`,
          });
        }
        if (merma > 0) {
          movimientos.push({
            id: `m-merma-${despacho.id}-${l.producto_id}`,
            fecha,
            producto_id: l.producto_id,
            tipo: "merma",
            cantidad: merma,
            referencia: `Merma ruta ${fecha}`,
          });
        }
      }

      // Cuadre: casi siempre exacto, de vez en cuando con diferencia.
      const diferencia = rand() < 0.2 ? -Math.round(rand() * 120) : 0;
      despacho.efectivo_contado = r2(totalRuta + diferencia);
      if (diferencia !== 0) despacho.nota = "Diferencia pendiente de aclarar";
      despachos.push(despacho);
    }

    // 4. Venta a granel en el changui (jueves y viernes).
    if (dow === 4 || dow === 5) {
      const prod = PRODUCTOS.find((x) => x.id === "p-horneado")!;
      const piezas = 2 + Math.floor(rand() * 3);
      for (let i = 0; i < piezas; i++) {
        const gramos = 250 + Math.floor(rand() * 6) * 125;
        const kg = r2(gramos / 1000);
        if ((stock.get(prod.id) ?? 0) < kg) break;
        const importe = r2(kg * prod.precio_lista);
        ventas.push({
          id: `vt-${folioVenta}`,
          folio: `T-${`${folioVenta}`.padStart(5, "0")}`,
          fecha,
          hora: `1${i}:15`,
          canal: "changui",
          despacho_id: null,
          cliente_id: null,
          cliente_libre: "Público changüí",
          lineas: [
            {
              producto_id: prod.id,
              cantidad: gramos,
              unidad: "g",
              precio_unitario: prod.precio_lista,
              importe,
            },
          ],
          total: importe,
          pagado: importe,
        });
        folioVenta++;
        mueve(prod.id, -kg);
        movimientos.push({
          id: `m-chg-${fecha}-${i}`,
          fecha,
          producto_id: prod.id,
          tipo: "venta_changui",
          cantidad: kg,
          referencia: `Changüí ${fecha}`,
        });
      }
    }

    // 5. Gastos del dia (la leche se paga aparte, por liquidacion semanal).
    for (const g of plantillaGastos) {
      if (g.dow !== dow) continue;
      if (g.categoria === "mantenimiento" && rand() < 0.6) continue;
      gastos.push({
        id: `g-${gi++}`,
        fecha,
        categoria: g.categoria,
        concepto: g.concepto,
        monto: r2(g.monto * (0.92 + rand() * 0.16)),
      });
    }

    fecha = addDays(fecha, 1);
  }

  return {
    productos: PRODUCTOS,
    proveedores: PROVEEDORES,
    entregas,
    cuajadas,
    movimientos,
    clientes: CLIENTES,
    precios_cliente: PRECIOS_CLIENTE,
    pedidos_recurrentes: PEDIDOS_RECURRENTES,
    despachos,
    ventas,
    gastos,
  };
}

/** Fecha de hoy congelada al construir la semilla (util para encabezados). */
export const FECHA_DEMO = toISO(new Date());
