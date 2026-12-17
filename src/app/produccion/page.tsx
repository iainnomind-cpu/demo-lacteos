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
import {
  costearCuajada,
  costoPromedioPorProducto,
  nombreProducto,
  nombreProveedor,
  rendimientoPorProveedor,
} from "@/lib/calc";
import { fechaConDia, finSemana, hoyISO, inicioSemana } from "@/lib/dates";
import { kilos, numero, numero2, pct, pesos, pesosCortos } from "@/lib/format";
import { useDatos } from "@/lib/store";

export default function Produccion() {
  const { state, listo, acciones } = useDatos();
  const [fecha, setFecha] = useState(hoyISO());
  const [proveedorId, setProveedorId] = useState("");
  const [litros, setLitros] = useState("");
  const [insumos, setInsumos] = useState("180");
  const [rinde, setRinde] = useState<Record<string, string>>({});
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [detalle, setDetalle] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const desde = inicioSemana(hoyISO());
  const hasta = finSemana(hoyISO());

  const semana = useMemo(
    () => state.cuajadas.filter((c) => c.fecha >= desde && c.fecha <= hasta),
    [state.cuajadas, desde, hasta],
  );
  const costos = useMemo(() => costoPromedioPorProducto(state), [state]);
  const rend = useMemo(() => rendimientoPorProveedor(state), [state]);

  const litrosNum = Number(litros) || 0;
  const kilosCaptura = Object.values(rinde).reduce((s, v) => s + (Number(v) || 0), 0);
  const rendPreview = litrosNum > 0 ? kilosCaptura / litrosNum : 0;
  const costoLeche =
    litrosNum * (state.proveedores.find((p) => p.id === proveedorId)?.precio_litro ?? 0);
  const costoTotalPreview = costoLeche + (Number(insumos) || 0);
  const puedeGuardar = proveedorId !== "" && litrosNum > 0 && kilosCaptura > 0;

  const cuajadaDetalle = state.cuajadas.find((c) => c.id === detalle);

  async function guardar() {
    if (!puedeGuardar) return;
    setGuardando(true);
    try {
      await acciones.registrarCuajada({
        fecha,
        proveedor_id: proveedorId,
        litros: litrosNum,
        insumos_costo: Number(insumos) || 0,
        productos: Object.entries(rinde)
          .map(([producto_id, v]) => ({ producto_id, kilos: Number(v) || 0 }))
          .filter((l) => l.kilos > 0),
        nota: nota || undefined,
      });
      setMensaje(
        `Cuajada registrada: ${numero(litrosNum)} L → ${numero(kilosCaptura)} kg (${numero2(
          rendPreview * 100,
        )} kg por 100 L)`,
      );
      setLitros("");
      setRinde({});
      setNota("");
    } finally {
      setGuardando(false);
    }
  }

  if (!listo) {
    return (
      <Pagina titulo="Producción">
        <Vacio>Cargando información...</Vacio>
      </Pagina>
    );
  }

  const litrosSemana = semana.reduce((s, c) => s + c.litros, 0);
  const kilosSemana = semana.reduce((s, c) => s + c.productos.reduce((t, l) => t + l.kilos, 0), 0);
  const costoSemana = semana.reduce((s, c) => s + costearCuajada(c, state).costo_total, 0);

  return (
    <Pagina
      titulo="Producción por cuajada"
      descripcion="Cada cuajada es un tambo de un lechero identificado. De aquí salen el rendimiento real y el costo por kilo de cada producto."
    >
      <Lecturas>
        <Indicador etiqueta="Cuajadas de la semana" valor={numero(semana.length)} />
        <Indicador etiqueta="Leche procesada" valor={`${numero(litrosSemana)} L`}
          tono="azul"
        />
        <Indicador
          etiqueta="Producto obtenido"
          valor={kilos(kilosSemana)}
          detalle={`${numero2(litrosSemana > 0 ? (kilosSemana / litrosSemana) * 100 : 0)} kg por 100 L`}
          tono="ambar"
        />
        <Indicador etiqueta="Costo de producción" valor={pesosCortos(costoSemana)}
          tono="ambar"
        />
      </Lecturas>

      <Tarjeta
        titulo="Registrar cuajada"
        subtitulo="Captura los litros del tambo y los kilos que salieron de cada producto"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Campo etiqueta="Fecha">
            <Entrada type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </Campo>
          <Campo etiqueta="Lechero del tambo">
            <Seleccion value={proveedorId} onChange={(e) => setProveedorId(e.target.value)}>
              <option value="">Selecciona...</option>
              {state.proveedores
                .filter((p) => p.activo)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
            </Seleccion>
          </Campo>
          <Campo etiqueta="Litros del tambo">
            <Entrada
              type="number"
              min="0"
              step="1"
              inputMode="decimal"
              value={litros}
              onChange={(e) => setLitros(e.target.value)}
            />
          </Campo>
          <Campo etiqueta="Insumos directos ($)" ayuda="Cuajo, sal, gas, empaque">
            <Entrada
              type="number"
              min="0"
              step="10"
              value={insumos}
              onChange={(e) => setInsumos(e.target.value)}
            />
          </Campo>
        </div>

        <p className="mt-5 mb-2 text-xs font-semibold text-suave">
          Producto obtenido
        </p>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {state.productos.map((p) => (
            <Campo key={p.id} etiqueta={`${p.nombre} (${p.unidad === "pieza" ? "pz" : "kg"})`}>
              <Entrada
                type="number"
                min="0"
                step="0.5"
                inputMode="decimal"
                placeholder="0"
                value={rinde[p.id] ?? ""}
                onChange={(e) => setRinde({ ...rinde, [p.id]: e.target.value })}
              />
            </Campo>
          ))}
          <Campo etiqueta="Nota">
            <Entrada
              placeholder="Observación del tambo"
              value={nota}
              onChange={(e) => setNota(e.target.value)}
            />
          </Campo>
        </div>

        {litrosNum > 0 && kilosCaptura > 0 && (
          <div className="mt-4 grid gap-3 rounded-[5px] border border-regla bg-tinte p-4 sm:grid-cols-4">
            <div>
              <p className="text-[11px] text-suave">Rendimiento</p>
              <p className="num text-lg font-semibold">{numero2(rendPreview * 100)} kg / 100 L</p>
            </div>
            <div>
              <p className="text-[11px] text-suave">Costo de la leche</p>
              <p className="num text-lg font-semibold">{pesos(costoLeche)}</p>
            </div>
            <div>
              <p className="text-[11px] text-suave">Costo total del lote</p>
              <p className="num text-lg font-semibold">{pesos(costoTotalPreview)}</p>
            </div>
            <div>
              <p className="text-[11px] text-suave">Costo medio por kilo</p>
              <p className="num text-lg font-semibold">
                {pesos(kilosCaptura > 0 ? costoTotalPreview / kilosCaptura : 0)}
              </p>
            </div>
          </div>
        )}

        <div className="mt-4">
          <Boton onClick={guardar} deshabilitado={!puedeGuardar || guardando}>
            {guardando ? "Guardando..." : "Registrar cuajada"}
          </Boton>
        </div>
        {mensaje && (
          <div className="mt-3">
            <Aviso tono="verde">{mensaje}</Aviso>
          </div>
        )}
      </Tarjeta>

      <Tarjeta titulo="Costo real por producto" subtitulo="Promedio ponderado de todas las cuajadas">
        <Tabla>
          <thead>
            <tr>
              <Th>Producto</Th>
              <Th alineado="der">Costo por kilo</Th>
              <Th alineado="der">Precio de lista</Th>
              <Th alineado="der">Margen</Th>
              <Th alineado="der">Peso de costeo</Th>
            </tr>
          </thead>
          <tbody>
            {state.productos.map((p) => {
              const costo = costos.get(p.id) ?? 0;
              const margen = p.precio_lista - costo;
              const margenPct = p.precio_lista > 0 ? (margen / p.precio_lista) * 100 : 0;
              return (
                <tr key={p.id}>
                  <Td fuerte>{p.nombre}</Td>
                  <Td alineado="der">{costo > 0 ? pesos(costo) : "—"}</Td>
                  <Td alineado="der">{pesos(p.precio_lista)}</Td>
                  <Td alineado="der">
                    <Etiqueta tono={margenPct >= 30 ? "verde" : margenPct >= 15 ? "ambar" : "rojo"}>
                      {pesos(margen)} ({pct(margenPct)})
                    </Etiqueta>
                  </Td>
                  <Td alineado="der">{numero2(p.peso_costeo)}</Td>
                </tr>
              );
            })}
          </tbody>
        </Tabla>
        <p className="mt-3 text-xs text-suave">
          El peso de costeo reparte el costo del tambo entre los coproductos: el asadero absorbe mas costo
          que el requeson, que es subproducto de la misma cuajada. Se calibra con el cliente.
        </p>
      </Tarjeta>

      <Tarjeta titulo="Historial de cuajadas" subtitulo="Da clic en una fila para ver su costeo">
        <Tabla>
          <thead>
            <tr>
              <Th>Folio</Th>
              <Th>Fecha</Th>
              <Th>Lechero</Th>
              <Th alineado="der">Litros</Th>
              <Th alineado="der">Kilos</Th>
              <Th alineado="der">kg/100 L</Th>
              <Th alineado="der">Costo lote</Th>
              <Th></Th>
            </tr>
          </thead>
          <tbody>
            {[...state.cuajadas]
              .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.folio.localeCompare(a.folio))
              .slice(0, 25)
              .map((c) => {
                const co = costearCuajada(c, state);
                const prom = rend.general * 100;
                const bajo = co.rendimiento * 100 < prom * 0.92;
                return (
                  <tr
                    key={c.id}
                    onClick={() => setDetalle(detalle === c.id ? null : c.id)}
                    className="cursor-pointer hover:bg-tinte"
                  >
                    <Td fuerte>{c.folio}</Td>
                    <Td>{fechaConDia(c.fecha)}</Td>
                    <Td>{nombreProveedor(state, c.proveedor_id)}</Td>
                    <Td alineado="der">{numero(c.litros)}</Td>
                    <Td alineado="der">{numero(co.kilos_totales)}</Td>
                    <Td alineado="der">
                      <Etiqueta tono={bajo ? "rojo" : "verde"}>{numero2(co.rendimiento * 100)}</Etiqueta>
                    </Td>
                    <Td alineado="der">{pesos(co.costo_total)}</Td>
                    <Td className="text-xs text-suave">{c.nota ?? ""}</Td>
                  </tr>
                );
              })}
          </tbody>
        </Tabla>
      </Tarjeta>

      {cuajadaDetalle && (
        <Tarjeta
          titulo={`Costeo de ${cuajadaDetalle.folio}`}
          subtitulo={`${numero(cuajadaDetalle.litros)} L de ${nombreProveedor(
            state,
            cuajadaDetalle.proveedor_id,
          )} el ${fechaConDia(cuajadaDetalle.fecha)}`}
          acciones={
            <Boton variante="secundario" onClick={() => setDetalle(null)}>
              Cerrar
            </Boton>
          }
        >
          {(() => {
            const co = costearCuajada(cuajadaDetalle, state);
            return (
              <>
                <Lecturas>
                  <Indicador etiqueta="Costo de la leche" valor={pesos(co.costo_leche)} />
                  <Indicador etiqueta="Insumos" valor={pesos(co.costo_insumos)} />
                  <Indicador etiqueta="Costo total" valor={pesos(co.costo_total)} />
                  <Indicador
                    etiqueta="Rendimiento"
                    valor={`${numero2(co.rendimiento * 100)} kg/100 L`}
                    tono={co.rendimiento * 100 < 10 ? "rojo" : "verde"}
                  />
                </Lecturas>
                <Tabla>
                  <thead>
                    <tr>
                      <Th>Producto</Th>
                      <Th alineado="der">Obtenido</Th>
                      <Th alineado="der">Costo unitario</Th>
                      <Th alineado="der">Costo asignado</Th>
                      <Th alineado="der">Precio lista</Th>
                      <Th alineado="der">Margen</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {co.lineas.map((l) => {
                      const prod = state.productos.find((p) => p.id === l.producto_id);
                      const precio = prod?.precio_lista ?? 0;
                      const margenPct = precio > 0 ? ((precio - l.costo_unitario) / precio) * 100 : 0;
                      return (
                        <tr key={l.producto_id}>
                          <Td fuerte>{nombreProducto(state, l.producto_id)}</Td>
                          <Td alineado="der">{numero(l.kilos)}</Td>
                          <Td alineado="der">{pesos(l.costo_unitario)}</Td>
                          <Td alineado="der">{pesos(l.costo_total)}</Td>
                          <Td alineado="der">{pesos(precio)}</Td>
                          <Td alineado="der">
                            <Etiqueta tono={margenPct >= 30 ? "verde" : margenPct >= 15 ? "ambar" : "rojo"}>
                              {pct(margenPct)}
                            </Etiqueta>
                          </Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Tabla>
              </>
            );
          })()}
        </Tarjeta>
      )}
    </Pagina>
  );
}
