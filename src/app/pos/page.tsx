"use client";

import { useEffect, useMemo, useState } from "react";
import { Boton, Etiqueta } from "@/components/ui";
import { cantidadBase, nombreProducto, precioEfectivo, r2, stockBodega, stockEnRuta } from "@/lib/calc";
import { fechaConDia } from "@/lib/dates";
import { numero2, pesos, unidadTexto } from "@/lib/format";
import { enlaceWhatsApp, encolarEnvio, leerEnvios, quitarEnvio, type EnvioPendiente } from "@/lib/envios";
import {
  conectarImpresora,
  hayBluetooth,
  imprimirTexto,
  impresoraConectada,
} from "@/lib/impresora";
import { useDatos } from "@/lib/store";
import type { Producto, Venta, VentaLinea } from "@/lib/types";

/**
 * Punto de venta.
 *
 * A diferencia del resto del sistema, esta pantalla no se desplaza: ocupa
 * exactamente el alto de la ventana y se divide en dos, productos a la
 * izquierda y ticket a la derecha, con el total y el cobro siempre visibles.
 * Es la pantalla que se usa de pie, con prisa y con una sola mano.
 */

interface LineaEdit {
  producto_id: string;
  cantidad: number;
  unidad: "kg" | "pieza" | "g";
  precio_unitario: number;
}

const TECLAS = ["7", "8", "9", "4", "5", "6", "1", "2", "3", "0", "00", "borrar"];

export default function PuntoDeVenta() {
  const { state, listo, acciones, conexion } = useDatos();
  const [canal, setCanal] = useState<"ruta" | "changui">("ruta");
  const [clienteId, setClienteId] = useState("");
  const [lineas, setLineas] = useState<LineaEdit[]>([]);
  const [granelId, setGranelId] = useState<string>("p-horneado");
  const [gramos, setGramos] = useState("");
  const [cobrando, setCobrando] = useState(false);
  const [ticket, setTicket] = useState<Venta | null>(null);
  const [impresora, setImpresora] = useState<string | null>(null);
  const [envios, setEnvios] = useState<EnvioPendiente[]>([]);
  const [verEnvios, setVerEnvios] = useState(false);
  const [avisoTicket, setAvisoTicket] = useState<string | null>(null);

  useEffect(() => {
    void leerEnvios().then(setEnvios);
  }, []);

  const abierto = state.despachos.find((d) => d.estado !== "cerrado") ?? null;

  const clientes = useMemo(
    () =>
      abierto
        ? state.clientes.filter((c) => c.activo && c.dias.includes(abierto.dia))
        : state.clientes.filter((c) => c.activo),
    [state.clientes, abierto],
  );

  /** Lo que realmente se puede vender: la camioneta si hay ruta, si no la bodega. */
  const disponible = useMemo(() => {
    const base = abierto && canal === "ruta" ? stockEnRuta(state) : stockBodega(state);
    const copia = new Map(base);
    for (const l of lineas) {
      copia.set(l.producto_id, (copia.get(l.producto_id) ?? 0) - cantidadBase(l as VentaLinea));
    }
    return copia;
  }, [state, abierto, canal, lineas]);

  const total = r2(
    lineas.reduce(
      (s, l) =>
        s + (l.unidad === "g" ? (l.cantidad / 1000) * l.precio_unitario : l.cantidad * l.precio_unitario),
      0,
    ),
  );

  const importeGranel = useMemo(() => {
    const prod = state.productos.find((p) => p.id === granelId);
    return r2((Number(gramos || 0) / 1000) * (prod?.precio_lista ?? 0));
  }, [gramos, granelId, state.productos]);

  if (!listo) {
    return (
      <div className="flex h-[60vh] items-center justify-center text-[14px] text-suave">
        Cargando información...
      </div>
    );
  }

  const cliente = state.clientes.find((c) => c.id === clienteId) ?? null;

  function precioDe(p: Producto) {
    return precioEfectivo(state, canal === "ruta" ? clienteId || null : null, p.id);
  }

  function agregar(p: Producto) {
    if (canal === "changui") {
      setGranelId(p.id);
      return;
    }
    setLineas((prev) => {
      const i = prev.findIndex((l) => l.producto_id === p.id && l.unidad !== "g");
      if (i >= 0) {
        const copia = [...prev];
        copia[i] = { ...copia[i], cantidad: r2(copia[i].cantidad + 1) };
        return copia;
      }
      return [...prev, { producto_id: p.id, cantidad: 1, unidad: p.unidad, precio_unitario: precioDe(p) }];
    });
  }

  function cambiar(i: number, delta: number) {
    setLineas((prev) =>
      prev
        .map((l, idx) => (idx === i ? { ...l, cantidad: r2(l.cantidad + delta) } : l))
        .filter((l) => l.cantidad > 0),
    );
  }

  function fijarCantidad(i: number, valor: number) {
    setLineas((prev) => prev.map((l, idx) => (idx === i ? { ...l, cantidad: valor } : l)));
  }

  function quitar(i: number) {
    setLineas((prev) => prev.filter((_, idx) => idx !== i));
  }

  function tecla(t: string) {
    if (t === "borrar") {
      setGramos((g) => g.slice(0, -1));
      return;
    }
    setGramos((g) => (g + t).replace(/^0+(?=\d)/, "").slice(0, 6));
  }

  function agregarGranel() {
    const g = Number(gramos);
    const prod = state.productos.find((p) => p.id === granelId);
    if (!prod || g <= 0) return;
    setLineas((prev) => [
      ...prev,
      { producto_id: prod.id, cantidad: g, unidad: "g", precio_unitario: prod.precio_lista },
    ]);
    setGramos("");
  }

  function cargarPedidoFijo() {
    const pr = state.pedidos_recurrentes.filter(
      (p) => p.cliente_id === clienteId && (!abierto || p.dia === abierto.dia),
    );
    setLineas(
      pr.map((p) => {
        const prod = state.productos.find((x) => x.id === p.producto_id)!;
        return {
          producto_id: p.producto_id,
          cantidad: p.cantidad,
          unidad: prod.unidad,
          precio_unitario: precioEfectivo(state, clienteId, p.producto_id),
        };
      }),
    );
  }

  async function cobrar() {
    if (lineas.length === 0) return;
    setCobrando(true);
    try {
      const vl: VentaLinea[] = lineas.map((l) => ({
        producto_id: l.producto_id,
        cantidad: l.cantidad,
        unidad: l.unidad,
        precio_unitario: l.precio_unitario,
        importe: r2(
          l.unidad === "g" ? (l.cantidad / 1000) * l.precio_unitario : l.cantidad * l.precio_unitario,
        ),
      }));
      const venta = await acciones.registrarVenta({
        canal,
        despacho_id: canal === "ruta" ? abierto?.id ?? null : null,
        cliente_id: canal === "ruta" ? clienteId || null : null,
        cliente_libre: canal === "changui" ? "Público del changüí" : undefined,
        lineas: vl,
      });
      setTicket(venta);
      setLineas([]);
    } finally {
      setCobrando(false);
    }
  }

  async function imprimir() {
    setAvisoTicket(null);
    if (!hayBluetooth()) {
      window.print();
      return;
    }
    try {
      if (!impresoraConectada()) {
        const nombre = await conectarImpresora();
        setImpresora(nombre);
      }
      await imprimirTexto(textoTicket);
      setAvisoTicket('Ticket enviado a la impresora.');
    } catch (e) {
      setAvisoTicket(
        e instanceof Error ? e.message : 'No se pudo imprimir. Usa el diálogo del navegador.',
      );
    }
  }

  async function guardarEnvio() {
    if (!ticket) return;
    await encolarEnvio({
      folio: ticket.folio,
      cliente: ticket.cliente_id
        ? (state.clientes.find((c) => c.id === ticket.cliente_id)?.nombre ?? 'Cliente')
        : 'Mostrador',
      telefono,
      texto: textoTicket,
      fecha: ticket.fecha,
    });
    setEnvios(await leerEnvios());
    setAvisoTicket('Guardado. Se manda en cuanto haya señal.');
  }

  const textoTicket = ticket
    ? [
        "ITZANIA LÁCTEOS",
        "Quesos artesanales, Tamazula",
        `Ticket ${ticket.folio}`,
        `${fechaConDia(ticket.fecha)} ${ticket.hora}`,
        ticket.cliente_id
          ? `Cliente: ${state.clientes.find((c) => c.id === ticket.cliente_id)?.nombre ?? ""}`
          : "Venta de mostrador",
        "--------------------------------",
        ...ticket.lineas.map(
          (l) =>
            `${unidadTexto(l.unidad, l.cantidad)} ${nombreProducto(state, l.producto_id)} a ${pesos(
              l.precio_unitario,
            )} = ${pesos(l.importe)}`,
        ),
        "--------------------------------",
        `TOTAL: ${pesos(ticket.total)}`,
        "Pago en efectivo. Gracias por su compra.",
      ].join("\n")
    : "";

  const telefono = ticket?.cliente_id
    ? state.clientes.find((c) => c.id === ticket.cliente_id)?.telefono ?? ""
    : "";

  return (
    <div className="flex h-[calc(100dvh-57px)] flex-col lg:h-screen">
      {/* Barra superior: canal, cliente y contexto de la ruta. */}
      <header className="no-print flex shrink-0 flex-wrap items-center gap-3 border-b border-regla bg-panel px-4 py-2.5 lg:px-6">
        <h1 className="text-[16px] font-semibold">Punto de venta</h1>

        <div className="flex overflow-hidden rounded-[5px] border border-regla">
          {(["ruta", "changui"] as const).map((c) => (
            <button
              key={c}
              onClick={() => {
                setCanal(c);
                setLineas([]);
              }}
              className={`h-9 px-3 text-[13px] font-medium transition-colors ${
                canal === c ? "bg-tinta text-white" : "bg-panel hover:bg-tinte"
              }`}
            >
              {c === "ruta" ? "Venta en ruta" : "Changüí (granel)"}
            </button>
          ))}
        </div>

        {canal === "ruta" && (
          <>
            <select
              value={clienteId}
              onChange={(e) => setClienteId(e.target.value)}
              className="h-9 min-w-[210px] rounded-[5px] border border-regla bg-panel px-2.5 text-[13.5px]"
            >
              <option value="">Venta de mostrador</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
            {clienteId && (
              <Boton variante="secundario" onClick={cargarPedidoFijo} className="h-9">
                Su pedido fijo
              </Boton>
            )}
          </>
        )}

        <div className="ml-auto flex items-center gap-2">
          {envios.length > 0 && (
            <button
              onClick={() => setVerEnvios((v) => !v)}
              className="rounded-[4px] bg-ambar-tenue px-2 py-1 text-[11.5px] font-medium text-ambar"
            >
              {envios.length} ticket{envios.length === 1 ? "" : "s"} por mandar
            </button>
          )}
          {canal === "ruta" &&
            (abierto ? (
              <Etiqueta tono="azul">
                Ruta {abierto.dia} · {abierto.repartidor}
              </Etiqueta>
            ) : (
              <Etiqueta tono="ambar">Sin ruta abierta, no cuenta para el cuadre</Etiqueta>
            ))}
        </div>
      </header>

      {verEnvios && envios.length > 0 && (
        <div className="no-print shrink-0 border-b border-regla bg-ambar-tenue px-4 py-3 lg:px-6">
          <p className="mb-2 text-[12.5px] font-medium text-ambar">
            Tickets guardados sin señal.{" "}
            {conexion.enLinea
              ? "Ya hay conexión: puedes mandarlos."
              : "Se quedan aquí hasta que vuelva la señal."}
          </p>
          <ul className="flex flex-wrap gap-2">
            {envios.map((e) => (
              <li
                key={e.folio}
                className="flex items-center gap-2.5 rounded-[5px] border border-ambar/30 bg-panel px-2.5 py-1.5 text-[12.5px]"
              >
                <span className="font-semibold">{e.folio}</span>
                <span className="text-suave">{e.cliente}</span>
                {conexion.enLinea && (
                  <a
                    href={enlaceWhatsApp(e.telefono, e.texto)}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => void quitarEnvio(e.folio).then(setEnvios)}
                    className="font-medium text-tinta underline underline-offset-2"
                  >
                    Mandar
                  </a>
                )}
                <button
                  onClick={() => void quitarEnvio(e.folio).then(setEnvios)}
                  className="text-suave"
                >
                  Quitar
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* ------------------------------------------------ productos */}
        <section className="min-h-0 flex-1 overflow-y-auto bg-fondo p-4 lg:p-5">
          {canal === "changui" && (
            <div className="mb-4 grid gap-4 rounded-md border border-regla bg-panel p-4 sm:grid-cols-[1fr_auto]">
              <div className="flex flex-col justify-between">
                <div>
                  <p className="text-[12.5px] font-medium text-suave">Pesando</p>
                  <p className="mt-0.5 text-[18px] font-semibold">{nombreProducto(state, granelId)}</p>
                  <p className="text-[12.5px] text-suave">
                    {pesos(state.productos.find((p) => p.id === granelId)?.precio_lista ?? 0)} por kilo ·
                    toca otro producto para cambiarlo
                  </p>
                </div>
                <div className="mt-4 rounded-[5px] border border-regla bg-tinte px-4 py-3">
                  <div className="flex items-end justify-between">
                    <span className="num text-[30px] font-semibold leading-none">
                      {gramos === "" ? "0" : gramos}
                      <span className="ml-1 text-[14px] font-medium text-suave">g</span>
                    </span>
                    <span className="num text-[26px] font-semibold leading-none text-verde">
                      {pesos(importeGranel)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid w-full grid-cols-3 gap-1.5 sm:w-[228px]">
                {TECLAS.map((t) => (
                  <button
                    key={t}
                    onClick={() => tecla(t)}
                    className="h-12 rounded-[5px] border border-regla bg-panel text-[16px] font-semibold transition-colors hover:bg-tinte active:bg-regla"
                  >
                    {t === "borrar" ? "←" : t}
                  </button>
                ))}
                <button
                  onClick={() => setGramos("")}
                  className="h-11 rounded-[5px] border border-regla bg-panel text-[13px] font-medium hover:bg-tinte"
                >
                  Limpiar
                </button>
                <button
                  onClick={agregarGranel}
                  disabled={Number(gramos) <= 0}
                  className="col-span-2 h-11 rounded-[5px] bg-tinta text-[13.5px] font-semibold text-white transition-colors hover:bg-[#28332e] disabled:bg-regla disabled:text-suave"
                >
                  Agregar al ticket
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
            {state.productos
              .filter((p) => p.activo)
              .map((p) => {
                const hay = disponible.get(p.id) ?? 0;
                const agotado = hay <= 0;
                const seleccionado = canal === "changui" && granelId === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => agregar(p)}
                    className={`flex min-h-[94px] flex-col justify-between rounded-md border p-3 text-left transition-colors ${
                      seleccionado
                        ? "border-tinta bg-tinta text-white"
                        : agotado
                          ? "border-rojo/30 bg-rojo-tenue"
                          : "border-regla bg-panel hover:border-tinta/40 hover:bg-tinte"
                    }`}
                  >
                    <span className="text-[14.5px] font-semibold leading-tight">{p.nombre}</span>
                    <span>
                      <span
                        className={`num block text-[15px] font-semibold ${
                          seleccionado ? "text-white" : "text-tinta"
                        }`}
                      >
                        {pesos(precioDe(p))}
                        <span className="text-[12px] font-normal">
                          {" "}
                          / {p.unidad === "pieza" ? "pieza" : "kg"}
                        </span>
                      </span>
                      <span
                        className={`mt-0.5 block text-[12px] ${
                          seleccionado ? "text-white/70" : agotado ? "font-medium text-rojo" : "text-suave"
                        }`}
                      >
                        {agotado
                          ? "Sin existencia"
                          : `${numero2(hay)} ${p.unidad === "pieza" ? "pz" : "kg"} ${
                              abierto && canal === "ruta" ? "en la camioneta" : "en bodega"
                            }`}
                      </span>
                    </span>
                  </button>
                );
              })}
          </div>
        </section>

        {/* ---------------------------------------------------- ticket */}
        <aside className="no-print flex max-h-[46vh] shrink-0 flex-col border-t border-regla bg-panel lg:max-h-none lg:w-[380px] lg:border-l lg:border-t-0">
          <div className="flex shrink-0 items-center justify-between border-b border-regla px-4 py-3">
            <div>
              <p className="text-[14.5px] font-semibold">Ticket</p>
              <p className="text-[12px] text-suave">
                {canal === "changui"
                  ? "Venta de mostrador en el changüí"
                  : cliente
                    ? cliente.nombre
                    : "Venta de mostrador"}
              </p>
            </div>
            {lineas.length > 0 && (
              <button onClick={() => setLineas([])} className="text-[12.5px] font-medium text-rojo">
                Vaciar
              </button>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4">
            {lineas.length === 0 ? (
              <p className="py-10 text-center text-[13.5px] text-suave">
                Toca un producto para empezar la venta.
              </p>
            ) : (
              <ul className="divide-y divide-regla">
                {lineas.map((l, i) => {
                  const importe =
                    l.unidad === "g"
                      ? (l.cantidad / 1000) * l.precio_unitario
                      : l.cantidad * l.precio_unitario;
                  return (
                    <li key={`${l.producto_id}-${i}`} className="py-2.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[13.5px] font-semibold">
                          {nombreProducto(state, l.producto_id)}
                        </span>
                        <span className="num text-[14px] font-semibold">{pesos(importe)}</span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        {l.unidad === "g" ? (
                          <span className="num rounded-[4px] bg-tinte px-2 py-1 text-[12.5px]">
                            {numero2(l.cantidad)} g
                          </span>
                        ) : (
                          <div className="flex items-center overflow-hidden rounded-[5px] border border-regla">
                            <button
                              onClick={() => cambiar(i, -1)}
                              className="h-8 w-8 text-[16px] font-semibold hover:bg-tinte"
                              aria-label="Quitar uno"
                            >
                              −
                            </button>
                            <input
                              value={l.cantidad}
                              onChange={(e) => fijarCantidad(i, Number(e.target.value) || 0)}
                              inputMode="decimal"
                              className="num h-8 w-12 border-x border-regla text-center text-[13.5px] outline-none"
                            />
                            <button
                              onClick={() => cambiar(i, 1)}
                              className="h-8 w-8 text-[16px] font-semibold hover:bg-tinte"
                              aria-label="Agregar uno"
                            >
                              +
                            </button>
                          </div>
                        )}
                        <span className="num text-[12px] text-suave">
                          a {pesos(l.precio_unitario)}
                          {l.unidad === "pieza" ? " / pieza" : " / kg"}
                        </span>
                        <button
                          onClick={() => quitar(i)}
                          className="ml-auto text-[12px] font-medium text-rojo"
                        >
                          Quitar
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="shrink-0 border-t border-regla px-4 py-3">
            <div className="mb-2.5 flex items-end justify-between">
              <span className="text-[13px] font-medium text-suave">
                Total {lineas.length > 0 && `· ${lineas.length} ${lineas.length === 1 ? "línea" : "líneas"}`}
              </span>
              <span className="num text-[30px] font-semibold leading-none">{pesos(total)}</span>
            </div>
            <button
              onClick={cobrar}
              disabled={lineas.length === 0 || cobrando}
              className="h-14 w-full rounded-[6px] bg-verde text-[16px] font-semibold text-white transition-colors hover:bg-[#0c5742] disabled:bg-regla disabled:text-suave"
            >
              {cobrando ? "Registrando..." : `Cobrar ${pesos(total)} en efectivo`}
            </button>
          </div>
        </aside>
      </div>

      {/* ------------------------------------------- ticket ya cobrado */}
      {ticket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-tinta/50 p-4">
          <div id="ticket-impresion" className="aparece w-full max-w-[340px] rounded-md bg-panel p-5">
            <div className="mx-auto max-w-[280px] font-mono text-[11px] leading-relaxed">
              <p className="text-center text-[13px] font-bold">ITZANIA LÁCTEOS</p>
              <p className="mb-2 text-center text-[10px]">Quesos artesanales, Tamazula</p>
              <p>Ticket: {ticket.folio}</p>
              <p>
                {fechaConDia(ticket.fecha)} {ticket.hora}
              </p>
              <p>
                {ticket.cliente_id
                  ? state.clientes.find((c) => c.id === ticket.cliente_id)?.nombre
                  : "Venta de mostrador"}
              </p>
              <div className="my-2 border-t border-dashed border-regla" />
              {ticket.lineas.map((l, i) => (
                <div key={i} className="flex justify-between gap-2">
                  <span>
                    {unidadTexto(l.unidad, l.cantidad)} {nombreProducto(state, l.producto_id)}
                  </span>
                  <span>{pesos(l.importe)}</span>
                </div>
              ))}
              <div className="my-2 border-t border-dashed border-regla" />
              <div className="flex justify-between text-[13px] font-bold">
                <span>TOTAL</span>
                <span>{pesos(ticket.total)}</span>
              </div>
              <p className="mt-2 text-center text-[10px]">Pago en efectivo. Gracias.</p>
            </div>

            <div className="no-print mt-4 space-y-2">
              <Boton className="w-full" onClick={imprimir}>
                {hayBluetooth()
                  ? impresora
                    ? `Imprimir en ${impresora}`
                    : "Imprimir en la térmica"
                  : "Imprimir"}
              </Boton>

              {conexion.enLinea ? (
                <a
                  className="inline-flex h-10 w-full items-center justify-center rounded-[5px] border border-regla bg-panel px-3 text-[13.5px] font-medium hover:bg-tinte"
                  href={enlaceWhatsApp(telefono, textoTicket)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Mandar por WhatsApp
                </a>
              ) : (
                <Boton variante="secundario" className="w-full" onClick={guardarEnvio}>
                  Guardar para mandar con señal
                </Boton>
              )}

              {avisoTicket && (
                <p className="text-center text-[12.5px] text-suave">{avisoTicket}</p>
              )}

              <Boton
                variante="sutil"
                className="w-full"
                onClick={() => {
                  setTicket(null);
                  setAvisoTicket(null);
                }}
              >
                Nueva venta
              </Boton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
