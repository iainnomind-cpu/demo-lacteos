"use client";

import { useMemo, useState } from "react";
import {
  Aviso,
  Boton,
  Campo,
  Entrada,
  Etiqueta,
  Indicador,
  Lecturas,
  Pagina,
  Seleccion,
  Tabla,
  Tarjeta,
  Td,
  Th,
  Vacio,
} from "@/components/ui";
import { costoPromedioPorProducto, nombreProducto, stockBodega, stockEnRuta } from "@/lib/calc";
import { fechaConDia } from "@/lib/dates";
import { numero, numero2, pesos, pesosCortos } from "@/lib/format";
import { useDatos } from "@/lib/store";
import type { TipoMovimiento } from "@/lib/types";

const ETIQUETA_MOV: Record<TipoMovimiento, { texto: string; tono: "verde" | "rojo" | "ambar" | "azul" | "neutro" }> = {
  produccion: { texto: "Producción", tono: "verde" },
  retorno: { texto: "Retorno de ruta", tono: "azul" },
  carga: { texto: "Carga a ruta", tono: "ambar" },
  merma: { texto: "Merma", tono: "rojo" },
  venta_changui: { texto: "Venta changui", tono: "ambar" },
  ajuste: { texto: "Ajuste", tono: "neutro" },
};

export default function Inventario() {
  const { state, listo, acciones } = useDatos();
  const [filtro, setFiltro] = useState("");
  const [form, setForm] = useState({ producto_id: "", tipo: "merma", cantidad: "", referencia: "" });
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const bodega = useMemo(() => stockBodega(state), [state]);
  const enRuta = useMemo(() => stockEnRuta(state), [state]);
  const costos = useMemo(() => costoPromedioPorProducto(state), [state]);

  const movimientos = useMemo(
    () =>
      [...state.movimientos]
        .filter((m) => (filtro ? m.producto_id === filtro : true))
        .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id))
        .slice(0, 40),
    [state.movimientos, filtro],
  );

  if (!listo) {
    return (
      <Pagina titulo="Inventario">
        <Vacio>Cargando información...</Vacio>
      </Pagina>
    );
  }

  const valorBodega = state.productos.reduce(
    (s, p) => s + (bodega.get(p.id) ?? 0) * (costos.get(p.id) ?? 0),
    0,
  );
  const valorVenta = state.productos.reduce(
    (s, p) => s + (bodega.get(p.id) ?? 0) * p.precio_lista,
    0,
  );
  const mermaTotal = state.movimientos
    .filter((m) => m.tipo === "merma")
    .reduce((s, m) => s + m.cantidad, 0);

  async function guardar() {
    if (!form.producto_id || Number(form.cantidad) <= 0) return;
    setGuardando(true);
    try {
      await acciones.movimientoManual({
        producto_id: form.producto_id,
        tipo: form.tipo as "merma" | "ajuste",
        cantidad: Number(form.cantidad),
        referencia: form.referencia || (form.tipo === "merma" ? "Merma en bodega" : "Ajuste de conteo"),
      });
      setMensaje("Movimiento registrado.");
      setForm({ ...form, cantidad: "", referencia: "" });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Pagina
      titulo="Inventario"
      descripcion="Existencia en bodega, lo que va arriba de la camioneta y el movimiento que lo explica."
    >
      <Lecturas>
        <Indicador etiqueta="Valor al costo" valor={pesosCortos(valorBodega)} />
        <Indicador etiqueta="Valor a precio de venta" valor={pesosCortos(valorVenta)}
          tono="verde"
        />
        <Indicador
          etiqueta="Utilidad potencial"
          valor={pesosCortos(valorVenta - valorBodega)}
          tono="verde"
        />
        <Indicador
          etiqueta="Merma acumulada"
          valor={`${numero(mermaTotal)} kg`}
          tono={mermaTotal > 0 ? "rojo" : "neutro"}
        />
      </Lecturas>

      <Tarjeta titulo="Existencia por producto">
        <Tabla>
          <thead>
            <tr>
              <Th>Producto</Th>
              <Th alineado="der">En bodega</Th>
              <Th alineado="der">En ruta</Th>
              <Th alineado="der">Costo unitario</Th>
              <Th alineado="der">Valor al costo</Th>
              <Th alineado="der">Vida útil</Th>
              <Th alineado="centro">Estado</Th>
            </tr>
          </thead>
          <tbody>
            {state.productos.map((p) => {
              const cant = bodega.get(p.id) ?? 0;
              const costo = costos.get(p.id) ?? 0;
              return (
                <tr key={p.id} data-estado={cant <= 0 ? "alerta" : cant < 5 ? "aviso" : undefined}>
                  <Td fuerte>
                    {p.nombre}
                    {p.granel && <span className="ml-2 text-xs text-suave">granel</span>}
                  </Td>
                  <Td alineado="der" fuerte>
                    {numero2(cant)} {p.unidad === "pieza" ? "pz" : "kg"}
                  </Td>
                  <Td alineado="der">
                    {(enRuta.get(p.id) ?? 0) > 0 ? numero2(enRuta.get(p.id) ?? 0) : "—"}
                  </Td>
                  <Td alineado="der">{costo > 0 ? pesos(costo) : "—"}</Td>
                  <Td alineado="der">{pesos(cant * costo)}</Td>
                  <Td alineado="der">{p.vida_dias} días</Td>
                  <Td alineado="centro">
                    <Etiqueta tono={cant <= 0 ? "rojo" : cant < 5 ? "ambar" : "verde"} solido={cant < 5}>
                      {cant <= 0 ? "Agotado" : cant < 5 ? "Bajo" : "Suficiente"}
                    </Etiqueta>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Tabla>
      </Tarjeta>

      <Tarjeta titulo="Registrar merma o ajuste de conteo">
        <div className="grid gap-3 sm:grid-cols-4">
          <Campo etiqueta="Producto">
            <Seleccion
              value={form.producto_id}
              onChange={(e) => setForm({ ...form, producto_id: e.target.value })}
            >
              <option value="">Selecciona...</option>
              {state.productos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </Seleccion>
          </Campo>
          <Campo etiqueta="Tipo">
            <Seleccion value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
              <option value="merma">Merma (sale del inventario)</option>
              <option value="ajuste">Ajuste de conteo (entra)</option>
            </Seleccion>
          </Campo>
          <Campo etiqueta="Cantidad">
            <Entrada
              type="number"
              min="0"
              step="0.5"
              inputMode="decimal"
              value={form.cantidad}
              onChange={(e) => setForm({ ...form, cantidad: e.target.value })}
            />
          </Campo>
          <Campo etiqueta="Motivo">
            <Entrada
              placeholder="Ej. producto pasado de fecha"
              value={form.referencia}
              onChange={(e) => setForm({ ...form, referencia: e.target.value })}
            />
          </Campo>
        </div>
        <div className="mt-4">
          <Boton
            onClick={guardar}
            deshabilitado={!form.producto_id || Number(form.cantidad) <= 0 || guardando}
          >
            {guardando ? "Guardando..." : "Registrar movimiento"}
          </Boton>
        </div>
        {mensaje && (
          <div className="mt-3">
            <Aviso tono="verde">{mensaje}</Aviso>
          </div>
        )}
      </Tarjeta>

      <Tarjeta
        titulo="Kardex"
        subtitulo="Últimos movimientos de inventario"
        acciones={
          <Seleccion value={filtro} onChange={(e) => setFiltro(e.target.value)} className="min-w-48">
            <option value="">Todos los productos</option>
            {state.productos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </Seleccion>
        }
      >
        {movimientos.length === 0 ? (
          <Vacio>Sin movimientos.</Vacio>
        ) : (
          <Tabla>
            <thead>
              <tr>
                <Th>Fecha</Th>
                <Th>Producto</Th>
                <Th>Movimiento</Th>
                <Th alineado="der">Cantidad</Th>
                <Th>Referencia</Th>
              </tr>
            </thead>
            <tbody>
              {movimientos.map((m) => {
                const et = ETIQUETA_MOV[m.tipo];
                const entra = m.tipo === "produccion" || m.tipo === "retorno" || m.tipo === "ajuste";
                return (
                  <tr key={m.id}>
                    <Td>{fechaConDia(m.fecha)}</Td>
                    <Td>{nombreProducto(state, m.producto_id)}</Td>
                    <Td>
                      <Etiqueta tono={et.tono}>{et.texto}</Etiqueta>
                    </Td>
                    <Td alineado="der" fuerte>
                      <span className={entra ? "text-verde" : "text-rojo"}>
                        {entra ? "+" : "−"}
                        {numero2(m.cantidad)}
                      </span>
                    </Td>
                    <Td className="text-xs text-suave">{m.referencia}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Tabla>
        )}
      </Tarjeta>
    </Pagina>
  );
}
