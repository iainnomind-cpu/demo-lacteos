// Capa de datos LOCAL-FIRST.
//
// Regla del sistema: la verdad vive en el dispositivo. Toda captura se guarda
// en la base local y responde al instante, haya o no internet. Si el proyecto
// esta conectado a Supabase, cada cambio se apunta ademas en una cola y se
// sube cuando aparece senal. Si no hay Supabase, el sistema funciona igual:
// simplemente no hay respaldo en la nube.
//
// Nunca se pierde una captura por falta de conexion, y nunca hay que esperar
// a la red para registrar una entrega, una cuajada o una venta.

import * as db from "./db";
import { construirSemilla } from "./demo-data";
import { haySupabase, supabase } from "./supabase";
import type { DataState, TablaNombre } from "./types";

export const hayNube = haySupabase;

/** Que esta usando el sistema para guardar, para mostrarlo en la interfaz. */
export const modo: "local" | "local+nube" = haySupabase ? "local+nube" : "local";

function estadoVacio(): DataState {
  return {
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
  };
}

export function enLinea(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine;
}

async function leerLocal(): Promise<DataState> {
  const out = estadoVacio();
  await Promise.all(
    db.TABLAS.map(async (t) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (out as any)[t] = await db.leerTabla(t);
    }),
  );
  return out;
}

async function escribirTodo(state: DataState): Promise<void> {
  for (const t of db.TABLAS) {
    await db.guardarFilas(t, state[t] as unknown[]);
  }
}

/** Primera carga: trae de la nube si se puede, si no siembra la demo. */
async function sembrar(): Promise<DataState> {
  if (haySupabase && enLinea()) {
    try {
      const sb = supabase();
      const out = estadoVacio();
      await Promise.all(
        db.TABLAS.map(async (t) => {
          const { data, error } = await sb.from(t).select("*");
          if (error) throw new Error(`${t}: ${error.message}`);
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (out as any)[t] = data ?? [];
        }),
      );
      await escribirTodo(out);
      await db.escribirMeta("ultima_bajada", new Date().toISOString());
      return out;
    } catch {
      // Sin red o con la nube caida se arranca con la demo: el negocio no se
      // detiene porque el respaldo no conteste.
    }
  }
  const semilla = construirSemilla();
  await escribirTodo(semilla);
  return semilla;
}

export async function cargarEstado(): Promise<DataState> {
  if (!db.hayIndexedDB()) return construirSemilla();
  const local = await leerLocal();
  if (local.productos.length > 0) return local;
  return sembrar();
}

/** Deja el estado como recien instalado, con los datos de demostración. */
export async function reiniciar(): Promise<void> {
  if (!db.hayIndexedDB()) return;
  await db.vaciar();
}

// ----------------------------------------------------------------- escritura

/**
 * La cola solo tiene sentido si hay un respaldo a donde subir. Sin nube no se
 * apunta nada y la cola no crece: lo capturado antes de contratar un respaldo
 * se sube completo la primera vez, con la carga inicial de mas abajo.
 */
async function apuntarPendiente(
  tabla: TablaNombre,
  tipo: "insert" | "update" | "delete",
  id: string,
  datos?: unknown,
) {
  if (!haySupabase) return;
  await db.encolar({ tabla, tipo, id, datos, fecha: new Date().toISOString() });
}

export async function insertar(tabla: TablaNombre, fila: unknown) {
  await db.guardarFilas(tabla, [fila]);
  await apuntarPendiente(tabla, "insert", (fila as { id: string }).id, fila);
}

export async function insertarVarias(tabla: TablaNombre, filas: unknown[]) {
  if (filas.length === 0) return;
  await db.guardarFilas(tabla, filas);
  for (const f of filas) {
    await apuntarPendiente(tabla, "insert", (f as { id: string }).id, f);
  }
}

export async function actualizar(tabla: TablaNombre, id: string, cambios: unknown) {
  const actual = await db.leerFila<Record<string, unknown>>(tabla, id);
  const nueva = { ...(actual ?? { id }), ...(cambios as object) };
  await db.guardarFilas(tabla, [nueva]);
  await apuntarPendiente(tabla, "update", id, cambios);
}

export async function eliminar(tabla: TablaNombre, id: string) {
  await db.borrarFila(tabla, id);
  await apuntarPendiente(tabla, "delete", id);
}

// -------------------------------------------------------------- sincronizar

export interface ResultadoSync {
  estado: "sin-nube" | "sin-senal" | "al-dia" | "subido" | "error";
  subidos: number;
  pendientes: number;
  mensaje?: string;
}

const MARCA_RESPALDO_INICIAL = "respaldo_inicial";

/**
 * Primer respaldo: sube TODO lo que hay en el equipo.
 *
 * Es el puente entre las dos formas de trabajar. El negocio puede operar meses
 * sin internet y sin respaldo; el dia que se contrate uno, esta carga sube el
 * historial completo. De ahi en adelante basta con la cola de cambios.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function respaldoInicial(sb: any): Promise<number> {
  let subidas = 0;
  for (const tabla of db.TABLAS) {
    const filas = await db.leerTabla<Record<string, unknown>>(tabla);
    for (let i = 0; i < filas.length; i += 200) {
      const lote = filas.slice(i, i + 200);
      const { error } = await sb.from(tabla).upsert(lote);
      if (error) throw new Error(`${tabla}: ${error.message}`);
      subidas += lote.length;
    }
  }
  await db.escribirMeta(MARCA_RESPALDO_INICIAL, new Date().toISOString());
  return subidas;
}

/**
 * Trae el respaldo de la nube y reemplaza lo local.
 *
 * Sirve para dar de alta un equipo nuevo, o para recuperar uno que se perdio.
 * No se usa en la operacion diaria: ahi manda lo local.
 */
export async function descargarDeLaNube(): Promise<DataState> {
  if (!haySupabase) throw new Error("No hay respaldo configurado");
  if (!enLinea()) throw new Error("No hay conexión");
  const sb = supabase();
  const out = estadoVacio();
  for (const tabla of db.TABLAS) {
    const { data, error } = await sb.from(tabla).select("*");
    if (error) throw new Error(`${tabla}: ${error.message}`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (out as any)[tabla] = data ?? [];
  }
  await db.vaciar();
  await escribirTodo(out);
  await db.escribirMeta(MARCA_RESPALDO_INICIAL, new Date().toISOString());
  await db.escribirMeta("ultima_bajada", new Date().toISOString());
  return out;
}

export async function contarPendientes(): Promise<number> {
  if (!db.hayIndexedDB() || !haySupabase) return 0;
  return db.contarPendientes();
}

/**
 * Sube a la nube lo que se capturo sin conexion, en el mismo orden en que se
 * capturo. Si algo falla se detiene ahi y lo deja en la cola: nunca se
 * descarta un cambio del negocio.
 */
export async function sincronizar(): Promise<ResultadoSync> {
  if (!haySupabase) return { estado: "sin-nube", subidos: 0, pendientes: 0 };
  if (!enLinea()) {
    return { estado: "sin-senal", subidos: 0, pendientes: await db.contarPendientes() };
  }

  const sb = supabase();
  let subidos = 0;

  // La primera vez que hay nube se sube el historial completo del equipo.
  const yaHubo = await db.leerMeta<string>(MARCA_RESPALDO_INICIAL);
  if (!yaHubo) {
    try {
      subidos += await respaldoInicial(sb);
    } catch (e) {
      return {
        estado: "error",
        subidos,
        pendientes: await db.contarPendientes(),
        mensaje: e instanceof Error ? e.message : "No se pudo hacer el primer respaldo",
      };
    }
  }

  const cola = await db.leerPendientes();
  if (cola.length === 0) {
    if (subidos > 0) {
      await db.escribirMeta("ultima_subida", new Date().toISOString());
      return { estado: "subido", subidos, pendientes: 0 };
    }
    return { estado: "al-dia", subidos: 0, pendientes: 0 };
  }

  for (const p of cola) {
    try {
      if (p.tipo === "insert") {
        const { error } = await sb.from(p.tabla).upsert(p.datos as object);
        if (error) throw new Error(error.message);
      } else if (p.tipo === "update") {
        const { error } = await sb
          .from(p.tabla)
          .update(p.datos as object)
          .eq("id", p.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await sb.from(p.tabla).delete().eq("id", p.id);
        if (error) throw new Error(error.message);
      }
      if (p.clave !== undefined) await db.quitarPendiente(p.clave);
      subidos++;
    } catch (e) {
      return {
        estado: "error",
        subidos,
        pendientes: await db.contarPendientes(),
        mensaje: e instanceof Error ? e.message : "No se pudo subir",
      };
    }
  }

  await db.escribirMeta("ultima_subida", new Date().toISOString());
  return { estado: "subido", subidos, pendientes: 0 };
}

export async function ultimaSincronizacion(): Promise<string | undefined> {
  if (!db.hayIndexedDB()) return undefined;
  return db.leerMeta<string>("ultima_subida");
}
