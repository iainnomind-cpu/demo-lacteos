// Base de datos local del dispositivo (IndexedDB).
//
// El negocio opera sin internet: los datos viven aqui, en el celular o en la
// computadora de la planta, y la nube es solo un respaldo que se pone al dia
// cuando hay senal. Nada de lo que se captura depende de la conexion.
//
// Se usa IndexedDB y no localStorage porque el acopio diario, las cuajadas y
// los tickets de dos rutas por semana rebasan los 5 MB del localStorage en
// menos de un ano, y porque IndexedDB no bloquea la interfaz al escribir.

import type { TablaNombre } from "./types";

const NOMBRE = "itzania";
const VERSION = 1;

export const TABLAS: TablaNombre[] = [
  "productos",
  "proveedores",
  "entregas",
  "cuajadas",
  "movimientos",
  "clientes",
  "precios_cliente",
  "pedidos_recurrentes",
  "despachos",
  "ventas",
  "gastos",
];

/** Cambio hecho sin conexion, en espera de subir a la nube. */
export interface Pendiente {
  clave?: number;
  tabla: TablaNombre;
  tipo: "insert" | "update" | "delete";
  id: string;
  datos?: unknown;
  fecha: string;
}

let conexion: Promise<IDBDatabase> | null = null;

export function hayIndexedDB(): boolean {
  return typeof indexedDB !== "undefined";
}

function abrir(): Promise<IDBDatabase> {
  if (conexion) return conexion;
  conexion = new Promise((resolve, reject) => {
    const pet = indexedDB.open(NOMBRE, VERSION);
    pet.onupgradeneeded = () => {
      const db = pet.result;
      for (const t of TABLAS) {
        if (!db.objectStoreNames.contains(t)) db.createObjectStore(t, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("pendientes")) {
        db.createObjectStore("pendientes", { keyPath: "clave", autoIncrement: true });
      }
      if (!db.objectStoreNames.contains("meta")) {
        db.createObjectStore("meta");
      }
    };
    pet.onsuccess = () => resolve(pet.result);
    pet.onerror = () => reject(pet.error ?? new Error("No se pudo abrir la base local"));
  });
  return conexion;
}

function esperar<T>(pet: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    pet.onsuccess = () => resolve(pet.result);
    pet.onerror = () => reject(pet.error);
  });
}

function cerrarTransaccion(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function leerTabla<T>(tabla: TablaNombre): Promise<T[]> {
  const db = await abrir();
  const tx = db.transaction(tabla, "readonly");
  const filas = await esperar(tx.objectStore(tabla).getAll() as IDBRequest<T[]>);
  return filas;
}

export async function guardarFilas(tabla: TablaNombre, filas: unknown[]): Promise<void> {
  if (filas.length === 0) return;
  const db = await abrir();
  const tx = db.transaction(tabla, "readwrite");
  const almacen = tx.objectStore(tabla);
  for (const f of filas) almacen.put(f);
  await cerrarTransaccion(tx);
}

export async function leerFila<T>(tabla: TablaNombre, id: string): Promise<T | undefined> {
  const db = await abrir();
  const tx = db.transaction(tabla, "readonly");
  return esperar(tx.objectStore(tabla).get(id) as IDBRequest<T | undefined>);
}

export async function borrarFila(tabla: TablaNombre, id: string): Promise<void> {
  const db = await abrir();
  const tx = db.transaction(tabla, "readwrite");
  tx.objectStore(tabla).delete(id);
  await cerrarTransaccion(tx);
}

export async function vaciar(): Promise<void> {
  const db = await abrir();
  const tx = db.transaction([...TABLAS, "pendientes", "meta"], "readwrite");
  for (const t of TABLAS) tx.objectStore(t).clear();
  tx.objectStore("pendientes").clear();
  tx.objectStore("meta").clear();
  await cerrarTransaccion(tx);
}

// ------------------------------------------------------------- cola de envio

export async function encolar(p: Omit<Pendiente, "clave">): Promise<void> {
  const db = await abrir();
  const tx = db.transaction("pendientes", "readwrite");
  tx.objectStore("pendientes").add(p);
  await cerrarTransaccion(tx);
}

export async function leerPendientes(): Promise<Pendiente[]> {
  const db = await abrir();
  const tx = db.transaction("pendientes", "readonly");
  return esperar(tx.objectStore("pendientes").getAll() as IDBRequest<Pendiente[]>);
}

export async function contarPendientes(): Promise<number> {
  const db = await abrir();
  const tx = db.transaction("pendientes", "readonly");
  return esperar(tx.objectStore("pendientes").count());
}

export async function quitarPendiente(clave: number): Promise<void> {
  const db = await abrir();
  const tx = db.transaction("pendientes", "readwrite");
  tx.objectStore("pendientes").delete(clave);
  await cerrarTransaccion(tx);
}

// ------------------------------------------------------------------- memoria

export async function leerMeta<T>(clave: string): Promise<T | undefined> {
  const db = await abrir();
  const tx = db.transaction("meta", "readonly");
  return esperar(tx.objectStore("meta").get(clave) as IDBRequest<T | undefined>);
}

export async function escribirMeta(clave: string, valor: unknown): Promise<void> {
  const db = await abrir();
  const tx = db.transaction("meta", "readwrite");
  tx.objectStore("meta").put(valor, clave);
  await cerrarTransaccion(tx);
}
