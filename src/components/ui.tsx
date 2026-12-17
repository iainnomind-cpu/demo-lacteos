import React from "react";

/**
 * Piezas de interfaz del sistema.
 *
 * Dos reglas gobiernan todo lo que hay aqui:
 *  1. El color significa estado. Si algo no esta normal, en atencion, en
 *     alerta o es informativo, va en tinta.
 *  2. Una pantalla tiene un solo boton primario. Lo demas va callado.
 */

export type Tono = "neutro" | "verde" | "ambar" | "rojo" | "azul";

/**
 * El codigo de color del sistema (ver globals.css):
 *   azul lo que entra, ambar lo que cuesta o hay que vigilar,
 *   verde lo que esta en orden, rojo lo que hay que atender.
 */
const TEXTO_TONO: Record<Tono, string> = {
  neutro: "text-suave",
  verde: "text-verde",
  ambar: "text-ambar",
  rojo: "text-rojo",
  azul: "text-azul",
};

/** Relleno suave con texto del mismo tono: estados tranquilos. */
const FONDO_TONO: Record<Tono, string> = {
  neutro: "bg-tinte text-suave",
  verde: "bg-verde-tenue text-verde",
  ambar: "bg-ambar-tenue text-ambar",
  rojo: "bg-rojo-tenue text-rojo",
  azul: "bg-azul-tenue text-azul",
};

/** Relleno macizo: solo para lo que hay que ver desde lejos. */
const SOLIDO_TONO: Record<Tono, string> = {
  neutro: "bg-suave text-white",
  verde: "bg-verde text-white",
  ambar: "bg-ambar text-white",
  rojo: "bg-rojo text-white",
  azul: "bg-azul text-white",
};

const BARRA_TONO: Record<Tono, string> = {
  neutro: "bg-regla",
  verde: "bg-verde-vivo",
  ambar: "bg-ambar-vivo",
  rojo: "bg-rojo-vivo",
  azul: "bg-azul-vivo",
};

const BORDE_TONO: Record<Tono, string> = {
  neutro: "border-l-regla",
  verde: "border-l-verde-vivo",
  ambar: "border-l-ambar-vivo",
  rojo: "border-l-rojo-vivo",
  azul: "border-l-azul-vivo",
};

export function Pagina({
  titulo,
  descripcion,
  acciones,
  children,
}: {
  titulo: string;
  descripcion?: string;
  acciones?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-[1180px] px-5 py-7 lg:px-10 lg:py-9">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-regla pb-5">
        <div>
          <h1 className="text-[26px] font-semibold leading-tight lg:text-[30px]">{titulo}</h1>
          {descripcion && (
            <p className="mt-2 max-w-[64ch] text-[14px] leading-relaxed text-suave">{descripcion}</p>
          )}
        </div>
        {acciones && <div className="no-print flex flex-wrap items-center gap-2">{acciones}</div>}
      </header>
      <div className="space-y-6">{children}</div>
    </div>
  );
}

/**
 * Banda de lectura: las cifras de cabecera en un solo panel, separadas por
 * reglas finas. Es la firma del sistema y sustituye a las tarjetas sueltas.
 */
export function Lecturas({ children }: { children: React.ReactNode }) {
  // Las reglas entre cifras son el fondo del panel asomando por el hueco de
  // 1px de la rejilla: funciona con cualquier numero de lecturas y al envolver.
  return (
    <section
      className="panel-impreso grid gap-px overflow-hidden rounded-md border border-regla bg-panel"
      style={{ gridTemplateColumns: "repeat(auto-fit, minmax(152px, 1fr))" }}
    >
      {children}
    </section>
  );
}

/** Una cifra dentro de la banda de lectura. */
export function Indicador({
  etiqueta,
  valor,
  detalle,
  tono = "neutro",
}: {
  etiqueta: string;
  valor: string;
  detalle?: string;
  tono?: Tono;
}) {
  return (
    <div
      className={`border-l-[4px] bg-panel px-5 py-4 shadow-[0_0_0_0.5px_var(--color-regla)] ${BORDE_TONO[tono]}`}
    >
      <p className={`text-[12.5px] font-medium ${tono === "neutro" ? "text-suave" : TEXTO_TONO[tono]}`}>
        {etiqueta}
      </p>
      <p
        className={`num mt-1.5 text-[25px] font-semibold leading-none tracking-[-0.02em] ${
          tono === "rojo" || tono === "ambar" ? TEXTO_TONO[tono] : "text-tinta"
        }`}
      >
        {valor}
      </p>
      {detalle && <p className="mt-2 text-[12.5px] leading-snug text-suave">{detalle}</p>}
    </div>
  );
}

export function Tarjeta({
  titulo,
  subtitulo,
  acciones,
  children,
  className = "",
}: {
  titulo?: string;
  subtitulo?: string;
  acciones?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel-impreso rounded-md border border-regla bg-panel ${className}`}>
      {(titulo || acciones) && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-regla px-5 py-3.5">
          <div className="min-w-0">
            {titulo && <h2 className="text-[14.5px] font-semibold">{titulo}</h2>}
            {subtitulo && <p className="mt-0.5 text-[12.5px] text-suave">{subtitulo}</p>}
          </div>
          {acciones && <div className="no-print flex items-center gap-2">{acciones}</div>}
        </div>
      )}
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

export function Etiqueta({
  tono = "neutro",
  solido = false,
  children,
}: {
  tono?: Tono;
  /** Relleno macizo, para estados que no se pueden pasar por alto. */
  solido?: boolean;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 text-[11.5px] font-medium ${
        solido ? SOLIDO_TONO[tono] : FONDO_TONO[tono]
      }`}
    >
      {children}
    </span>
  );
}

/** Punto de color con su texto, para leer el estado de una fila de un vistazo. */
export function Semaforo({ tono, children }: { tono: Tono; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-[12.5px] font-medium ${TEXTO_TONO[tono]}`}>
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${BARRA_TONO[tono]}`} aria-hidden />
      {children}
    </span>
  );
}

export function Tabla({ children }: { children: React.ReactNode }) {
  return (
    <div className="-mx-5 overflow-x-auto px-5">
      <table className="tabla w-full border-collapse text-[13.5px]">{children}</table>
    </div>
  );
}

export function Th({
  children,
  alineado = "izq",
}: {
  children?: React.ReactNode;
  alineado?: "izq" | "der" | "centro";
}) {
  const a = alineado === "der" ? "text-right" : alineado === "centro" ? "text-center" : "text-left";
  return (
    <th
      className={`${a} whitespace-nowrap border-b border-regla pb-2.5 pr-4 text-[12px] font-medium text-suave`}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  alineado = "izq",
  fuerte = false,
  className = "",
}: {
  children?: React.ReactNode;
  alineado?: "izq" | "der" | "centro";
  fuerte?: boolean;
  className?: string;
}) {
  const a =
    alineado === "der" ? "text-right num" : alineado === "centro" ? "text-center" : "text-left";
  return (
    <td
      className={`${a} border-b border-regla/70 py-2.5 pr-4 align-middle ${
        fuerte ? "font-semibold" : ""
      } ${className}`}
    >
      {children}
    </td>
  );
}

export function Boton({
  children,
  variante = "primario",
  tipo = "button",
  onClick,
  deshabilitado = false,
  className = "",
}: {
  children: React.ReactNode;
  variante?: "primario" | "secundario" | "sutil" | "peligro";
  tipo?: "button" | "submit";
  onClick?: () => void;
  deshabilitado?: boolean;
  className?: string;
}) {
  // Deshabilitado no se resuelve con opacidad: un boton primario al 40% deja
  // el texto blanco ilegible. Cada variante tiene su propio estado apagado.
  const estilos: Record<string, string> = {
    primario:
      "bg-tinta text-white hover:bg-[#28332e] disabled:bg-regla disabled:text-suave disabled:hover:bg-regla",
    secundario:
      "border border-regla bg-panel hover:bg-tinte disabled:bg-tinte disabled:text-suave",
    sutil: "text-tinta hover:bg-tinte disabled:text-suave",
    peligro:
      "border border-rojo/25 bg-rojo-tenue text-rojo hover:bg-rojo/10 disabled:border-regla disabled:bg-tinte disabled:text-suave",
  };
  return (
    <button
      type={tipo}
      onClick={onClick}
      disabled={deshabilitado}
      className={`inline-flex h-10 items-center justify-center rounded-[5px] px-4 text-[13.5px] font-medium transition-colors disabled:cursor-not-allowed ${estilos[variante]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Campo({
  etiqueta,
  children,
  ayuda,
  className = "",
}: {
  etiqueta: string;
  children: React.ReactNode;
  ayuda?: string;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-[12.5px] font-medium text-suave">{etiqueta}</span>
      {children}
      {ayuda && <span className="mt-1.5 block text-[12px] text-suave">{ayuda}</span>}
    </label>
  );
}

const control =
  "h-11 w-full rounded-[5px] border border-regla bg-panel px-3 text-[14px] outline-none transition-colors placeholder:text-suave/60 focus:border-tinta sm:h-10";

export function Entrada(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const { className = "", ...resto } = props;
  return <input {...resto} className={`${control} ${className}`} />;
}

export function Seleccion(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const { className = "", children, ...resto } = props;
  return (
    <select {...resto} className={`${control} pr-8 ${className}`}>
      {children}
    </select>
  );
}

export function AreaTexto(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { className = "", ...resto } = props;
  return (
    <textarea
      {...resto}
      rows={props.rows ?? 2}
      className={`${control} h-auto py-2.5 ${className}`}
    />
  );
}

/** Estado vacio: dice que hacer, no que no hay nada. */
export function Vacio({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-[5px] border border-dashed border-regla px-4 py-7 text-center text-[13.5px] text-suave">
      {children}
    </p>
  );
}

export function Aviso({
  tono = "ambar",
  titulo,
  children,
}: {
  tono?: Tono;
  titulo?: string;
  children: React.ReactNode;
}) {
  const fondo: Record<Tono, string> = {
    neutro: "bg-tinte border-l-regla",
    verde: "bg-verde-tenue border-l-verde-vivo",
    ambar: "bg-ambar-tenue border-l-ambar-vivo",
    rojo: "bg-rojo-tenue border-l-rojo-vivo",
    azul: "bg-azul-tenue border-l-azul-vivo",
  };
  return (
    <div
      className={`rounded-r-[5px] border-l-[5px] px-4 py-3.5 text-[13.5px] leading-relaxed ${fondo[tono]}`}
    >
      {titulo && (
        <p className={`flex items-center gap-2 text-[14px] font-semibold ${TEXTO_TONO[tono]}`}>
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${BARRA_TONO[tono]}`} aria-hidden />
          {titulo}
        </p>
      )}
      <div className={titulo ? "mt-1.5" : ""}>{children}</div>
    </div>
  );
}

/** Barra para comparar magnitudes dentro de una tabla. */
export function Barra({ valor, max, tono = "verde" }: { valor: number; max: number; tono?: Tono }) {
  const pct = max > 0 ? Math.max(2, Math.round((valor / max) * 100)) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-regla/70">
      <div className={`h-full rounded-full ${BARRA_TONO[tono]}`} style={{ width: `${pct}%` }} />
    </div>
  );
}
