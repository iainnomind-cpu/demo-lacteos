"use client";

import { useDatos } from "@/lib/store";

/**
 * Dice la verdad sobre la conexión, sin asustar.
 *
 * Trabajar sin internet es lo normal en la planta y en la ruta, no un error:
 * por eso "sin conexión" se muestra en ámbar y acompañado de que todo se está
 * guardando. El rojo se reserva para cuando algo no se pudo subir.
 */
export default function EstadoConexion({ compacto = false }: { compacto?: boolean }) {
  const { conexion, acciones } = useDatos();
  const { enLinea, pendientes, sincronizando, hayNube, aviso } = conexion;

  const tono = aviso ? "rojo" : !enLinea ? "ambar" : pendientes > 0 ? "ambar" : "verde";
  const punto =
    tono === "rojo" ? "bg-rojo-vivo" : tono === "ambar" ? "bg-ambar-vivo" : "bg-verde-vivo";

  const texto = !hayNube
    ? "Guardado en este equipo"
    : !enLinea
      ? pendientes > 0
        ? `Sin conexión · ${pendientes} por subir`
        : "Sin conexión · todo guardado"
      : sincronizando
        ? "Subiendo..."
        : pendientes > 0
          ? `${pendientes} por subir`
          : "Respaldado en la nube";

  if (compacto) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11.5px] text-suave">
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${punto}`} aria-hidden />
        {!enLinea ? "Sin conexión" : pendientes > 0 ? `${pendientes} por subir` : "En línea"}
      </span>
    );
  }

  return (
    <div>
      <p className="flex items-center gap-2 text-[11.5px] text-suave">
        <span className={`h-2 w-2 shrink-0 rounded-full ${punto}`} aria-hidden />
        {texto}
      </p>
      {!hayNube && (
        <p className="mt-0.5 text-[11px] text-suave/80">Funciona sin internet</p>
      )}
      {hayNube && enLinea && pendientes > 0 && !sincronizando && (
        <button
          onClick={() => void acciones.sincronizar()}
          className="mt-1 text-[11.5px] font-medium text-tinta underline underline-offset-2"
        >
          Subir ahora
        </button>
      )}
      {aviso && <p className="mt-1 text-[11px] text-rojo">No se pudo subir: {aviso}</p>}
    </div>
  );
}
