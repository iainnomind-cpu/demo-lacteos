"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { cargaSugerida } from "@/lib/calc";
import { fromISO, hoyISO, inicioSemana } from "@/lib/dates";
import EstadoConexion from "./EstadoConexion";
import { useDatos } from "@/lib/store";
import type { DiaRuta } from "@/lib/types";

type Item = { href: string; nombre: string; nota: string; aviso?: "despacho" | "rutas" | "pago" };

const GRUPOS: { grupo: string; items: Item[] }[] = [
  {
    grupo: "Dirección",
    items: [{ href: "/", nombre: "Tablero", nota: "La semana de un vistazo" }],
  },
  {
    grupo: "Producción",
    items: [
      { href: "/acopio", nombre: "Acopio de leche", nota: "Entrega diaria de cada lechero" },
      { href: "/acopio/liquidacion", nombre: "Liquidación semanal", nota: "Pago a lecheros", aviso: "pago" },
      { href: "/produccion", nombre: "Cuajadas", nota: "Rendimiento y costo real" },
      { href: "/calidad", nombre: "Calidad de leche", nota: "Quién entrega leche rebajada" },
      { href: "/inventario", nombre: "Inventario", nota: "Bodega y camioneta" },
    ],
  },
  {
    grupo: "Comercial",
    items: [
      { href: "/clientes", nombre: "Clientes", nota: "Precios y pedido fijo" },
      { href: "/clientes/mapa", nombre: "Mapa de clientes", nota: "Dónde está cada tienda" },
      { href: "/rutas", nombre: "Rutas y pedidos", nota: "Qué subir a la camioneta", aviso: "rutas" },
      { href: "/despacho", nombre: "Despacho y cuadre", nota: "Salida, retorno y efectivo", aviso: "despacho" },
      { href: "/pos", nombre: "Punto de venta", nota: "Cobrar y mandar el ticket" },
    ],
  },
  {
    grupo: "Administración",
    items: [
      { href: "/gastos", nombre: "Gastos", nota: "En qué se gastó" },
      { href: "/reportes", nombre: "Balance semanal", nota: "Cómo cerró el negocio" },
    ],
  },
];

const TODOS = GRUPOS.flatMap((g) => g.items);

function IconoMenu({ cerrar = false }: { cerrar?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
      {cerrar ? (
        <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      ) : (
        <path d="M2.5 5h13M2.5 9h13M2.5 13h13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      )}
    </svg>
  );
}

function Marca() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex h-8 w-8 items-center justify-center rounded-[5px] bg-tinta text-[12px] font-bold tracking-tight text-white">
        IL
      </span>
      <span className="leading-tight">
        <span className="block text-[14px] font-semibold">Itzania Lácteos</span>
        <span className="block text-[11.5px] text-suave">Sistema de control</span>
      </span>
    </span>
  );
}

export default function Nav() {
  const ruta = usePathname();
  const { state, listo } = useDatos();
  const [abierto, setAbierto] = useState(false);

  useEffect(() => setAbierto(false), [ruta]);

  const avisos = useMemo(() => {
    if (!listo) return { despacho: false, rutas: 0, pago: 0 };
    const hoy = hoyISO();
    const dow = fromISO(hoy).getDay();
    const proximo: DiaRuta = dow <= 2 || dow > 6 ? "martes" : "sabado";
    return {
      despacho: state.despachos.some((d) => d.estado !== "cerrado"),
      rutas: cargaSugerida(state, proximo).filter((c) => c.faltante > 0).length,
      pago: state.entregas.filter((e) => !e.pagada && e.fecha < inicioSemana(hoy)).length,
    };
  }, [state, listo]);

  const esActivo = (href: string) => (href === "/" ? ruta === "/" : ruta === href);
  const actual = TODOS.find((i) => esActivo(i.href));

  function Senal({ item }: { item: Item }) {
    if (item.aviso === "despacho" && avisos.despacho) {
      return (
        <span className="ml-auto rounded-[4px] bg-azul-tenue px-1.5 py-0.5 text-[11px] font-medium text-azul">
          en ruta
        </span>
      );
    }
    if (item.aviso === "rutas" && avisos.rutas > 0) {
      return (
        <span className="ml-auto rounded-[4px] bg-ambar-tenue px-1.5 py-0.5 text-[11px] font-medium text-ambar">
          falta {avisos.rutas}
        </span>
      );
    }
    if (item.aviso === "pago" && avisos.pago > 0) {
      return <span className="ml-auto h-1.5 w-1.5 rounded-full bg-ambar" aria-label="Pago pendiente" />;
    }
    return null;
  }

  function Lista({ compacto = false }: { compacto?: boolean }) {
    return (
      <div className={compacto ? "space-y-5 px-3 py-4" : "space-y-5 px-3 py-5"}>
        {GRUPOS.map((g) => (
          <div key={g.grupo}>
            <p className="mb-1.5 px-2.5 text-[11.5px] font-medium text-suave">{g.grupo}</p>
            <ul className="space-y-0.5">
              {g.items.map((it) => {
                const activo = esActivo(it.href);
                return (
                  <li key={it.href}>
                    <Link
                      href={it.href}
                      aria-current={activo ? "page" : undefined}
                      className={`relative flex items-center gap-2 rounded-[5px] py-2 pl-3 pr-2.5 text-[13.5px] transition-colors ${
                        activo
                          ? "bg-tinte font-semibold text-tinta"
                          : "text-suave hover:bg-tinte hover:text-tinta"
                      }`}
                    >
                      {activo && (
                        <span className="absolute bottom-1.5 left-0 top-1.5 w-[3px] rounded-full bg-tinta" />
                      )}
                      <span className="min-w-0">
                        {it.nombre}
                        {compacto && <span className="block text-[12px] font-normal text-suave">{it.nota}</span>}
                      </span>
                      <Senal item={it} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    );
  }

  return (
    <>
      {/* Barra de celular: dónde estoy y cómo llego a otro lado. */}
      <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-regla bg-panel px-4 lg:hidden">
        <div className="min-w-0">
          <Marca />
          <div className="mt-0.5 pl-[42px]">
            <EstadoConexion compacto />
          </div>
        </div>
        <button
          onClick={() => setAbierto(true)}
          className="flex h-10 items-center gap-2 rounded-[5px] border border-regla px-3 text-[13.5px] font-medium"
          aria-expanded={abierto}
        >
          <IconoMenu />
          {actual ? actual.nombre.split(" ")[0] : "Menú"}
        </button>
      </header>

      {abierto && (
        <div className="no-print fixed inset-0 z-40 lg:hidden">
          <button
            className="absolute inset-0 bg-tinta/40"
            onClick={() => setAbierto(false)}
            aria-label="Cerrar menú"
          />
          <nav className="aparece absolute inset-y-0 left-0 w-[86%] max-w-[330px] overflow-y-auto bg-panel">
            <div className="flex h-14 items-center justify-between border-b border-regla px-4">
              <Marca />
              <button
                onClick={() => setAbierto(false)}
                className="flex h-9 w-9 items-center justify-center rounded-[5px] border border-regla"
                aria-label="Cerrar menú"
              >
                <IconoMenu cerrar />
              </button>
            </div>
            <Lista compacto />
          </nav>
        </div>
      )}

      {/* Riel de escritorio. */}
      <nav className="no-print hidden shrink-0 border-r border-regla bg-panel lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[244px] lg:flex-col lg:overflow-y-auto">
        <div className="border-b border-regla px-5 py-4">
          <Marca />
        </div>
        <Lista />
        <div className="mt-auto border-t border-regla px-5 py-3">
          <EstadoConexion />
        </div>
      </nav>
    </>
  );
}
