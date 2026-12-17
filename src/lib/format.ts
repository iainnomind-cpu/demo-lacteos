const mx = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  minimumFractionDigits: 2,
});

const mx0 = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  maximumFractionDigits: 0,
});

const num = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 1 });
const num2 = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 2 });

export function pesos(n: number): string {
  return mx.format(n ?? 0);
}

export function pesosCortos(n: number): string {
  return mx0.format(n ?? 0);
}

export function numero(n: number): string {
  return num.format(n ?? 0);
}

export function numero2(n: number): string {
  return num2.format(n ?? 0);
}

export function kilos(n: number): string {
  return `${num.format(n ?? 0)} kg`;
}

export function litros(n: number): string {
  return `${num.format(n ?? 0)} L`;
}

export function pct(n: number): string {
  return `${num.format(n ?? 0)}%`;
}

export function unidadTexto(unidad: "kg" | "pieza" | "g", cantidad: number): string {
  if (unidad === "g") return `${num.format(cantidad)} g`;
  if (unidad === "pieza") return `${num.format(cantidad)} ${cantidad === 1 ? "pieza" : "piezas"}`;
  return `${num.format(cantidad)} kg`;
}

/** El dia de ruta como se escribe, no como se guarda. */
export function diaTexto(dia: "martes" | "sabado"): string {
  return dia === "sabado" ? "sábado" : "martes";
}
