// Tickets que se quedaron esperando señal para mandarse por WhatsApp.
//
// WhatsApp necesita internet: en una tienda sin señal el ticket se imprime en
// la térmica y, si el cliente lo quiere también por WhatsApp, se guarda aquí.
// Al volver la señal el sistema avisa cuántos quedaron y se mandan con un
// toque, sin tener que acordarse de cuáles eran.

import { escribirMeta, hayIndexedDB, leerMeta } from "./db";

export interface EnvioPendiente {
  folio: string;
  cliente: string;
  telefono: string;
  texto: string;
  fecha: string;
}

const CLAVE = "envios_whatsapp";

export async function leerEnvios(): Promise<EnvioPendiente[]> {
  if (!hayIndexedDB()) return [];
  return (await leerMeta<EnvioPendiente[]>(CLAVE)) ?? [];
}

export async function encolarEnvio(envio: EnvioPendiente): Promise<void> {
  if (!hayIndexedDB()) return;
  const cola = await leerEnvios();
  if (cola.some((e) => e.folio === envio.folio)) return;
  await escribirMeta(CLAVE, [...cola, envio]);
}

export async function quitarEnvio(folio: string): Promise<EnvioPendiente[]> {
  if (!hayIndexedDB()) return [];
  const cola = (await leerEnvios()).filter((e) => e.folio !== folio);
  await escribirMeta(CLAVE, cola);
  return cola;
}

/** El enlace de WhatsApp, listo para abrirse cuando haya señal. */
export function enlaceWhatsApp(telefono: string, texto: string): string {
  const numero = telefono ? `52${telefono.replace(/\D/g, "")}` : "";
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}
