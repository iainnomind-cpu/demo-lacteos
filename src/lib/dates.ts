// Utilidades de fecha. La semana del negocio corre de lunes a domingo,
// porque la leche se liquida por semana.

export function hoyISO(): string {
  return toISO(new Date());
}

export function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function fromISO(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, n: number): string {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** Lunes de la semana a la que pertenece la fecha. */
export function inicioSemana(iso: string): string {
  const d = fromISO(iso);
  const dow = d.getDay(); // 0 domingo
  const delta = dow === 0 ? -6 : 1 - dow;
  d.setDate(d.getDate() + delta);
  return toISO(d);
}

export function finSemana(iso: string): string {
  return addDays(inicioSemana(iso), 6);
}

export function enRango(iso: string, desde: string, hasta: string): boolean {
  return iso >= desde && iso <= hasta;
}

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic",
];

export function nombreDia(iso: string): string {
  return DIAS[fromISO(iso).getDay()];
}

/** "12 nov" */
export function fechaCorta(iso: string): string {
  const d = fromISO(iso);
  return `${d.getDate()} ${MESES[d.getMonth()]}`;
}

/** "mar 12 nov" */
export function fechaConDia(iso: string): string {
  return `${nombreDia(iso).slice(0, 3)} ${fechaCorta(iso)}`;
}

export function rangoSemanaTexto(iso: string): string {
  return `${fechaCorta(inicioSemana(iso))} al ${fechaCorta(finSemana(iso))}`;
}

/** Ultimas N fechas que caen en los dias de ruta indicados (0=dom..6=sab). */
export function ultimosDiasSemana(desde: string, hasta: string, dows: number[]): string[] {
  const out: string[] = [];
  let cur = desde;
  while (cur <= hasta) {
    if (dows.includes(fromISO(cur).getDay())) out.push(cur);
    cur = addDays(cur, 1);
  }
  return out;
}
