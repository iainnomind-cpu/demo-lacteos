"use client";

import { useMemo, useState } from "react";
import { Aviso, Boton, Etiqueta, Pagina, Tabla, Tarjeta, Td, Th, Vacio } from "@/components/ui";
import { pedidosDelDia } from "@/lib/calc";
import { diaTexto, numero } from "@/lib/format";
import { useDatos } from "@/lib/store";
import type { DiaRuta } from "@/lib/types";

export default function MapaClientes() {
  const { state, listo } = useDatos();
  const [dia, setDia] = useState<DiaRuta | "todos">("sabado");

  const clientes = useMemo(
    () =>
      state.clientes
        .filter((c) => c.activo && (dia === "todos" || c.dias.includes(dia)))
        .sort((a, b) => a.orden - b.orden),
    [state.clientes, dia],
  );

  const puntos = useMemo(() => {
    const W = 760;
    const H = 420;
    if (clientes.length === 0) return { lista: [], bbox: "", W, H };
    const lats = clientes.map((c) => c.lat);
    const lngs = clientes.map((c) => c.lng);
    const minLat = Math.min(...lats) - 0.004;
    const maxLat = Math.max(...lats) + 0.004;
    const minLng = Math.min(...lngs) - 0.004;
    const maxLng = Math.max(...lngs) + 0.004;
    const lista = clientes.map((c, i) => ({
      cliente: c,
      indice: i + 1,
      // Se deja margen a la derecha para que quepa la etiqueta del cliente.
      x: ((c.lng - minLng) / (maxLng - minLng)) * (W - 230) + 40,
      y: H - (((c.lat - minLat) / (maxLat - minLat)) * (H - 80) + 40),
    }));
    return {
      lista,
      bbox: `${minLng},${minLat},${maxLng},${maxLat}`,
      W,
      H,
    };
  }, [clientes]);

  if (!listo) {
    return (
      <Pagina titulo="Mapa de clientes">
        <Vacio>Cargando información...</Vacio>
      </Pagina>
    );
  }

  const pedidos = dia === "todos" ? [] : pedidosDelDia(state, dia);
  const rutaGoogle =
    clientes.length > 0
      ? `https://www.google.com/maps/dir/${clientes.map((c) => `${c.lat},${c.lng}`).join("/")}`
      : "#";

  return (
    <Pagina
      titulo="Mapa de clientes"
      descripcion="Dónde está cada tienda y en qué orden se visita. Con esto, la ruta la puede hacer alguien más."
      acciones={
        <>
          {(["martes", "sabado", "todos"] as const).map((d) => (
            <Boton key={d} variante={dia === d ? "primario" : "secundario"} onClick={() => setDia(d)}>
              {d === "todos" ? "Todos" : `Ruta del ${diaTexto(d)}`}
            </Boton>
          ))}
          <a
            href={rutaGoogle}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center rounded-[5px] border border-regla bg-panel px-3.5 py-2 text-sm font-medium hover:bg-tinte"
          >
            Ver ruta completa (necesita internet)
          </a>
        </>
      }
    >
      <Tarjeta
        titulo={dia === "todos" ? "Todos los clientes" : `Orden de visita — ruta del ${diaTexto(dia)}`}
        subtitulo="Croquis de posiciones reales (latitud y longitud capturadas en sitio)"
      >
        {puntos.lista.length === 0 ? (
          <Vacio>No hay clientes para ese día.</Vacio>
        ) : (
          <svg
            viewBox={`0 0 ${puntos.W} ${puntos.H}`}
            className="h-auto w-full rounded-[5px] border border-regla bg-tinte"
            role="img"
            aria-label="Croquis de ubicacion de clientes"
          >
            <defs>
              <pattern id="rejilla" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#e6ddca" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#rejilla)" />
            {dia !== "todos" && (
              <polyline
                points={puntos.lista.map((p) => `${p.x},${p.y}`).join(" ")}
                fill="none"
                stroke="#2f5d4b"
                strokeWidth="2"
                strokeDasharray="6 5"
                opacity="0.6"
              />
            )}
            {puntos.lista.map((p) => (
              <g key={p.cliente.id}>
                <circle cx={p.x} cy={p.y} r="13" fill="#2f5d4b" />
                <text
                  x={p.x}
                  y={p.y + 4}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill="#ffffff"
                >
                  {p.indice}
                </text>
                <text x={p.x + 18} y={p.y - 2} fontSize="12" fontWeight="600" fill="#221f1a">
                  {p.cliente.nombre}
                </text>
                <text x={p.x + 18} y={p.y + 12} fontSize="10" fill="#6e6658">
                  {p.cliente.poblacion}
                </text>
              </g>
            ))}
          </svg>
        )}
      </Tarjeta>

      <Aviso tono="verde" titulo="El croquis funciona sin internet">
        Las coordenadas de cada tienda están guardadas en el equipo, así que el croquis y la hoja de
        ruta se ven igual sin señal. Para navegar, el botón de cada parada abre la aplicación de mapas
        del celular, que puede llevar la zona descargada: en Google Maps, Menú → Mapas sin conexión →
        descargar Tamazula una vez con wifi, y la navegación funciona todo el año sin datos.
      </Aviso>

      <Tarjeta titulo="Hoja de ruta" subtitulo="Lo que el repartidor necesita saber en cada parada">
        <Tabla>
          <thead>
            <tr>
              <Th alineado="centro">#</Th>
              <Th>Tienda</Th>
              <Th>Recibe</Th>
              <Th>Dirección</Th>
              <Th>Teléfono</Th>
              <Th>Lleva</Th>
              <Th alineado="centro">Navegar</Th>
            </tr>
          </thead>
          <tbody>
            {clientes.map((c, i) => {
              const suyos = pedidos.filter((p) => p.cliente_id === c.id);
              return (
                <tr key={c.id}>
                  <Td alineado="centro" fuerte>
                    {i + 1}
                  </Td>
                  <Td fuerte>
                    {c.nombre}
                    <span className="block text-xs font-normal text-suave">{c.poblacion}</span>
                  </Td>
                  <Td>{c.contacto}</Td>
                  <Td className="max-w-56 text-xs text-suave">{c.direccion}</Td>
                  <Td className="text-xs">{c.telefono}</Td>
                  <Td className="text-xs">
                    {suyos.length === 0 ? (
                      <span className="text-suave">—</span>
                    ) : (
                      suyos.map((p) => (
                        <span key={p.producto_id} className="block">
                          {numero(p.cantidad)} ×{" "}
                          {state.productos.find((x) => x.id === p.producto_id)?.nombre}
                        </span>
                      ))
                    )}
                  </Td>
                  <Td alineado="centro">
                    <a
                      className="text-xs font-medium text-tinta underline underline-offset-2"
                      href={`geo:${c.lat},${c.lng}?q=${c.lat},${c.lng}(${encodeURIComponent(c.nombre)})`}
                    >
                      navegar
                    </a>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Tabla>
      </Tarjeta>

      <Aviso tono="verde" titulo="Esto resuelve el riesgo principal del negocio">
        Hoy, si Ramón no puede salir, la ruta no sale: nadie más sabe dónde están los clientes. Con esta
        hoja de ruta y el mapa, cualquier repartidor puede cubrir el día sin que nadie le explique nada.
      </Aviso>

      <div className="flex flex-wrap gap-2">
        {state.clientes.map((c) => (
          <Etiqueta key={c.id} tono={c.dias.includes("martes") ? "azul" : "verde"}>
            {c.nombre}
          </Etiqueta>
        ))}
      </div>
    </Pagina>
  );
}
