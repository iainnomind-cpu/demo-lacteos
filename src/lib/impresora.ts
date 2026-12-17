// Impresión del ticket SIN INTERNET, por Bluetooth.
//
// La impresora térmica de 58 mm que ya tiene contemplada el cliente se conecta
// directo al celular por Bluetooth: no pasa por la red, así que imprime igual
// en una tienda sin señal. Si el equipo no soporta Bluetooth web (iPhone, por
// ejemplo), queda el diálogo de impresión del navegador.

/** Servicios que usan las térmicas de 58 mm más comunes del mercado. */
const SERVICIOS = [
  "000018f0-0000-1000-8000-00805f9b34fb",
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
];

const ESC = 0x1b;
const GS = 0x1d;

export function hayBluetooth(): boolean {
  return typeof navigator !== "undefined" && "bluetooth" in navigator;
}

/** Las térmicas baratas no entienden UTF-8: se manda el texto sin acentos. */
function aPlano(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, "-")
    .replace(/[^\x20-\x7E\n]/g, "");
}

function comandos(texto: string): Uint8Array {
  const cuerpo = new TextEncoder().encode(aPlano(texto));
  const inicio = [ESC, 0x40]; // reiniciar impresora
  const fin = [0x0a, 0x0a, 0x0a, 0x0a, GS, 0x56, 0x00]; // avanzar y cortar
  const salida = new Uint8Array(inicio.length + cuerpo.length + fin.length);
  salida.set(inicio, 0);
  salida.set(cuerpo, inicio.length);
  salida.set(fin, inicio.length + cuerpo.length);
  return salida;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let caracteristica: any = null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let dispositivo: any = null;

export function impresoraConectada(): boolean {
  return Boolean(caracteristica);
}

export function nombreImpresora(): string | null {
  return dispositivo?.name ?? null;
}

/** Pide al usuario elegir su impresora. Se recuerda mientras la app esté abierta. */
export async function conectarImpresora(): Promise<string> {
  if (!hayBluetooth()) throw new Error("Este equipo no permite conectar impresoras por Bluetooth");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const bt = (navigator as any).bluetooth;
  dispositivo = await bt.requestDevice({
    acceptAllDevices: true,
    optionalServices: SERVICIOS,
  });
  const servidor = await dispositivo.gatt.connect();

  for (const uuid of SERVICIOS) {
    try {
      const servicio = await servidor.getPrimaryService(uuid);
      const lista = await servicio.getCharacteristics();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const escribible = lista.find((c: any) => c.properties.write || c.properties.writeWithoutResponse);
      if (escribible) {
        caracteristica = escribible;
        return dispositivo.name ?? "Impresora";
      }
    } catch {
      // ese servicio no está en esta impresora: se prueba el siguiente
    }
  }
  throw new Error("La impresora se conectó pero no acepta impresión por este medio");
}

/** Manda el ticket a la impresora ya conectada, en pedazos que soporte. */
export async function imprimirTexto(texto: string): Promise<void> {
  if (!caracteristica) throw new Error("No hay impresora conectada");
  const datos = comandos(texto);
  const TROZO = 180;
  for (let i = 0; i < datos.length; i += TROZO) {
    const parte = datos.slice(i, i + TROZO);
    if (caracteristica.properties.writeWithoutResponse) {
      await caracteristica.writeValueWithoutResponse(parte);
    } else {
      await caracteristica.writeValue(parte);
    }
    await new Promise((r) => setTimeout(r, 24));
  }
}

export function olvidarImpresora() {
  try {
    dispositivo?.gatt?.disconnect();
  } catch {
    // ya estaba desconectada
  }
  caracteristica = null;
  dispositivo = null;
}
