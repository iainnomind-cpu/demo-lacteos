"use client";

import Link from "next/link";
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
  Tabla,
  Tarjeta,
  Td,
  Th,
  Vacio,
} from "@/components/ui";
import { cantidadBase, cuadreDespacho, nombreCliente, nombreProducto } from "@/lib/calc";
import { fechaConDia } from "@/lib/dates";
import { diaTexto, numero2, pesos, pesosCortos } from "@/lib/format";
import { useDatos } from "@/lib/store";

export default function DespachoPage() {
  const { state, listo, acciones } = useDatos();
  const [retornos, setRetornos] = useState<Record<string, { ret: string; merma: string }>>({});
  const [efectivo, setEfectivo] = useState("");
  const [nota, setNota] = useState("");
  const [cerrando, setCerrando] = useState(false);

  const abierto = state.despachos.find((d) => d.estado !== "cerrado") ?? null;

  const ventasRuta = useMemo(
    () => (abierto ? state.ventas.filter((v) => v.despacho_id === abierto.id) : []),
    [state.ventas, abierto],
  );

  const vendidoPorProducto = useMemo(() => {
    const m = new Map<string, number>();
    for (const v of ventasRuta) {
      for (const l of v.lineas) {
        m.set(l.producto_id, (m.get(l.producto_id) ?? 0) + cantidadBase(l));
      }
    }
    return m;
  }, [ventasRuta]);

  const cerrados = useMemo(
    () =>
      [...state.despachos]
        .filter((d) => d.estado === "cerrado")
        .sort((a, b) => b.fecha.localeCompare(a.fecha))
        .slice(0, 10),
    [state.despachos],
  );

  if (!listo) {
    return (
      <Pagina titulo="Despacho y cuadre">
        <Vacio>Cargando información...</Vacio>
      </Pagina>
    );
  }

  const esperado = ventasRuta.reduce((s, v) => s + v.total, 0);
  const diferencia = efectivo === "" ? null : Number(efectivo) - esperado;

  async function cerrar() {
    if (!abierto) return;
    setCerrando(true);
    try {
      await acciones.cerrarDespacho({
        despacho_id: abierto.id,
        retornos: abierto.lineas.map((l) => ({
          producto_id: l.producto_id,
          retornado: Number(retornos[l.producto_id]?.ret ?? 0),
          merma: Number(retornos[l.producto_id]?.merma ?? 0),
        })),
        efectivo_contado: Number(efectivo) || 0,
        nota: nota || undefined,
      });
      setRetornos({});
      setEfectivo("");
      setNota("");
    } finally {
      setCerrando(false);
    }
  }

  return (
    <Pagina
      titulo="Despacho y cuadre de ruta"
      descripcion="Lo que salió, lo que se vendió, lo que regresó y el efectivo que entregó el repartidor."
      acciones={
        abierto ? (
          <Link
            href="/pos"
            className="inline-flex h-10 items-center rounded-[5px] bg-tinta px-4 text-[13.5px] font-medium text-white hover:bg-[#28332e]"
          >
            Registrar venta en ruta
          </Link>
        ) : (
          <Link
            href="/rutas"
            className="inline-flex h-10 items-center rounded-[5px] bg-tinta px-4 text-[13.5px] font-medium text-white hover:bg-[#28332e]"
          >
            Planear y abrir ruta
          </Link>
        )
      }
    >
      {!abierto ? (
        <Aviso tono="azul" titulo="No hay ruta abierta">
          Abre una ruta desde Rutas y pedidos: el sistema carga la camioneta con el pedido del día.
        </Aviso>
      ) : (
        <>
          <Lecturas>
            <Indicador
              etiqueta="Ruta"
              valor={`${abierto.dia} ${fechaConDia(abierto.fecha)}`}
              detalle={abierto.repartidor}
              tono="azul"
            />
            <Indicador etiqueta="Tickets del día" valor={String(ventasRuta.length)} />
            <Indicador etiqueta="Venta registrada" valor={pesosCortos(esperado)}
          tono="verde"
        />
            <Indicador
              etiqueta="Diferencia de caja"
              valor={diferencia === null ? "—" : pesos(diferencia)}
              detalle={diferencia === null ? "Captura el efectivo contado" : "Contado menos vendido"}
              tono={diferencia === null ? "neutro" : Math.abs(diferencia) < 1 ? "verde" : "rojo"}
            />
          </Lecturas>

          <Tarjeta
            titulo="Control de carga"
            subtitulo="Salida, venta y retorno por producto. El sistema calcula el sobrante esperado."
          >
            <Tabla>
              <thead>
                <tr>
                  <Th>Producto</Th>
                  <Th alineado="der">Salio</Th>
                  <Th alineado="der">Vendido</Th>
                  <Th alineado="der">Sobrante esperado</Th>
                  <Th alineado="der">Regresa</Th>
                  <Th alineado="der">Merma</Th>
                  <Th alineado="centro">Cuadra</Th>
                </tr>
              </thead>
              <tbody>
                {abierto.lineas.map((l) => {
                  const vendido = vendidoPorProducto.get(l.producto_id) ?? 0;
                  const esperadoSobrante = l.cargado - vendido;
                  const ret = Number(retornos[l.producto_id]?.ret ?? "");
                  const merma = Number(retornos[l.producto_id]?.merma ?? 0);
                  const capturado = retornos[l.producto_id]?.ret !== undefined;
                  const cuadra = Math.abs(ret + merma - esperadoSobrante) < 0.05;
                  return (
                    <tr key={l.producto_id} data-estado={capturado && !cuadra ? "alerta" : undefined}>
                      <Td fuerte>{nombreProducto(state, l.producto_id)}</Td>
                      <Td alineado="der">{numero2(l.cargado)}</Td>
                      <Td alineado="der">{numero2(vendido)}</Td>
                      <Td alineado="der" fuerte>
                        {numero2(esperadoSobrante)}
                      </Td>
                      <Td alineado="der" className="w-24">
                        <Entrada
                          type="number"
                          min="0"
                          step="0.5"
                          className="text-right"
                          placeholder={String(esperadoSobrante)}
                          value={retornos[l.producto_id]?.ret ?? ""}
                          onChange={(e) =>
                            setRetornos({
                              ...retornos,
                              [l.producto_id]: {
                                ret: e.target.value,
                                merma: retornos[l.producto_id]?.merma ?? "",
                              },
                            })
                          }
                        />
                      </Td>
                      <Td alineado="der" className="w-24">
                        <Entrada
                          type="number"
                          min="0"
                          step="0.5"
                          className="text-right"
                          value={retornos[l.producto_id]?.merma ?? ""}
                          onChange={(e) =>
                            setRetornos({
                              ...retornos,
                              [l.producto_id]: {
                                ret: retornos[l.producto_id]?.ret ?? "",
                                merma: e.target.value,
                              },
                            })
                          }
                        />
                      </Td>
                      <Td alineado="centro">
                        {!capturado ? (
                          <span className="text-xs text-suave">pendiente</span>
                        ) : (
                          <Etiqueta tono={cuadra ? "verde" : "rojo"} solido={!cuadra}>
                            {cuadra ? "sí" : "no"}
                          </Etiqueta>
                        )}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Tabla>

            <div className="mt-5 grid gap-3 border-t border-regla pt-4 sm:grid-cols-3">
              <Campo etiqueta="Efectivo contado" ayuda={`Venta registrada: ${pesos(esperado)}`}>
                <Entrada
                  type="number"
                  min="0"
                  step="1"
                  inputMode="decimal"
                  value={efectivo}
                  onChange={(e) => setEfectivo(e.target.value)}
                />
              </Campo>
              <Campo etiqueta="Observación del cierre">
                <Entrada value={nota} onChange={(e) => setNota(e.target.value)} />
              </Campo>
              <div className="flex items-end">
                <Boton onClick={cerrar} deshabilitado={cerrando || efectivo === ""}>
                  {cerrando ? "Cerrando..." : "Cerrar ruta y cuadrar"}
                </Boton>
              </div>
            </div>
            {diferencia !== null && Math.abs(diferencia) >= 1 && (
              <div className="mt-3">
                <Aviso tono="rojo">
                  Hay una diferencia de {pesos(diferencia)} entre lo vendido y lo contado. Queda registrada
                  con el nombre del repartidor.
                </Aviso>
              </div>
            )}
          </Tarjeta>

          <Tarjeta titulo="Tickets de esta ruta">
            {ventasRuta.length === 0 ? (
              <Vacio>Aún no se registran ventas en esta ruta.</Vacio>
            ) : (
              <Tabla>
                <thead>
                  <tr>
                    <Th>Folio</Th>
                    <Th>Hora</Th>
                    <Th>Cliente</Th>
                    <Th>Productos</Th>
                    <Th alineado="der">Total</Th>
                  </tr>
                </thead>
                <tbody>
                  {ventasRuta.map((v) => (
                    <tr key={v.id}>
                      <Td fuerte>{v.folio}</Td>
                      <Td>{v.hora}</Td>
                      <Td>{nombreCliente(state, v.cliente_id)}</Td>
                      <Td className="text-xs text-suave">
                        {v.lineas
                          .map((l) => `${numero2(l.cantidad)} ${nombreProducto(state, l.producto_id)}`)
                          .join(", ")}
                      </Td>
                      <Td alineado="der" fuerte>
                        {pesos(v.total)}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Tabla>
            )}
          </Tarjeta>
        </>
      )}

      <Tarjeta titulo="Historial de rutas cerradas" subtitulo="Con su cuadre de efectivo">
        {cerrados.length === 0 ? (
          <Vacio>Sin rutas cerradas.</Vacio>
        ) : (
          <Tabla>
            <thead>
              <tr>
                <Th>Fecha</Th>
                <Th>Ruta</Th>
                <Th>Repartidor</Th>
                <Th alineado="der">Tickets</Th>
                <Th alineado="der">Vendido</Th>
                <Th alineado="der">Contado</Th>
                <Th alineado="der">Diferencia</Th>
                <Th>Nota</Th>
              </tr>
            </thead>
            <tbody>
              {cerrados.map((d) => {
                const q = cuadreDespacho(state, d.id);
                return (
                  <tr key={d.id}>
                    <Td>{fechaConDia(d.fecha)}</Td>
                    <Td>
                      <Etiqueta tono={d.dia === "martes" ? "azul" : "verde"}>{diaTexto(d.dia)}</Etiqueta>
                    </Td>
                    <Td>{d.repartidor}</Td>
                    <Td alineado="der">{q.tickets}</Td>
                    <Td alineado="der">{pesos(q.esperado)}</Td>
                    <Td alineado="der">{q.contado === null ? "—" : pesos(q.contado)}</Td>
                    <Td alineado="der">
                      {q.diferencia === null ? (
                        "—"
                      ) : (
                        <Etiqueta tono={Math.abs(q.diferencia) < 1 ? "verde" : "rojo"}>
                          {pesos(q.diferencia)}
                        </Etiqueta>
                      )}
                    </Td>
                    <Td className="text-xs text-suave">{d.nota ?? ""}</Td>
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
