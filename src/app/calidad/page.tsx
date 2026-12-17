"use client";

import { useMemo, useState } from "react";
import {
  Aviso,
  Barra,
  Boton,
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
import {
  UMBRAL_DESVIACION,
  costearCuajada,
  nombreProveedor,
  rendimientoPorProveedor,
} from "@/lib/calc";
import { addDays, hoyISO, fechaConDia } from "@/lib/dates";
import { litros, numero, numero2, pct, pesos } from "@/lib/format";
import { useDatos } from "@/lib/store";

const PERIODOS = [
  { etiqueta: "Últimas 2 semanas", dias: 14 },
  { etiqueta: "Último mes", dias: 30 },
  { etiqueta: "Todo el historial", dias: 3650 },
];

export default function Calidad() {
  const { state, listo } = useDatos();
  const [periodo, setPeriodo] = useState(1);
  const hasta = hoyISO();
  const desde = addDays(hasta, -PERIODOS[periodo].dias);

  const { general, filas } = useMemo(
    () => rendimientoPorProveedor(state, desde, hasta),
    [state, desde, hasta],
  );

  const sospechosas = useMemo(
    () =>
      state.cuajadas
        .filter((c) => c.fecha >= desde && c.fecha <= hasta)
        .map((c) => ({ c, co: costearCuajada(c, state) }))
        .filter((x) => general > 0 && x.co.rendimiento < general * (1 + UMBRAL_DESVIACION / 100))
        .sort((a, b) => a.co.rendimiento - b.co.rendimiento)
        .slice(0, 15),
    [state, desde, hasta, general],
  );

  if (!listo) {
    return (
      <Pagina titulo="Calidad de la leche">
        <Vacio>Cargando información...</Vacio>
      </Pagina>
    );
  }

  const maxRend = Math.max(0.0001, ...filas.map((f) => f.rendimiento));
  const conAlerta = filas.filter((f) => f.alerta);
  const perdidaEstimada = sospechosas.reduce((s, x) => {
    const esperado = x.c.litros * general;
    const faltante = Math.max(0, esperado - x.co.kilos_totales);
    return s + faltante * x.co.costo_por_peso;
  }, 0);

  return (
    <Pagina
      titulo="Calidad de la leche por lechero"
      descripcion="El rendimiento de cada tambo es la forma de medir si la leche viene rebajada. No hace falta laboratorio: los kilos obtenidos lo dicen."
      acciones={PERIODOS.map((p, i) => (
        <Boton
          key={p.etiqueta}
          variante={i === periodo ? "primario" : "secundario"}
          onClick={() => setPeriodo(i)}
        >
          {p.etiqueta}
        </Boton>
      ))}
    >
      <Lecturas>
        <Indicador
          etiqueta="Rendimiento promedio del negocio"
          valor={`${numero2(general * 100)} kg / 100 L`}
          detalle={`Umbral de alerta: ${UMBRAL_DESVIACION}% debajo del promedio`}
          tono="azul"
        />
        <Indicador
          etiqueta="Lecheros con alerta"
          valor={numero(conAlerta.length)}
          detalle={conAlerta.map((f) => nombreProveedor(state, f.proveedor_id)).join(", ") || "Ninguno"}
          tono={conAlerta.length > 0 ? "rojo" : "verde"}
        />
        <Indicador
          etiqueta="Valor estimado del faltante"
          valor={pesos(perdidaEstimada)}
          detalle="Producto que no salió por rendimiento bajo"
          tono="ambar"
        />
      </Lecturas>

      {conAlerta.length > 0 && (
        <Aviso tono="rojo" titulo="Revisar con estos lecheros">
          {conAlerta.map((f) => (
            <p key={f.proveedor_id}>
              <strong>{nombreProveedor(state, f.proveedor_id)}</strong> rinde{" "}
              {numero2(f.rendimiento * 100)} kg por 100 L, {pct(Math.abs(f.desviacion))} por debajo del
              promedio, en {f.cuajadas} cuajadas y {litros(f.litros)} entregados.
            </p>
          ))}
        </Aviso>
      )}

      <Tarjeta titulo="Rendimiento por lechero" subtitulo="Kilos de producto obtenidos por cada 100 litros">
        <Tabla>
          <thead>
            <tr>
              <Th>Lechero</Th>
              <Th alineado="der">Cuajadas</Th>
              <Th alineado="der">Litros</Th>
              <Th alineado="der">Kilos</Th>
              <Th alineado="der">kg/100 L</Th>
              <Th></Th>
              <Th alineado="der">vs promedio</Th>
              <Th alineado="centro">Estado</Th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.proveedor_id} data-estado={f.alerta ? "alerta" : f.desviacion < 0 ? "aviso" : undefined}>
                <Td fuerte>{nombreProveedor(state, f.proveedor_id)}</Td>
                <Td alineado="der">{f.cuajadas}</Td>
                <Td alineado="der">{numero(f.litros)}</Td>
                <Td alineado="der">{numero(f.kilos)}</Td>
                <Td alineado="der" fuerte>
                  {numero2(f.rendimiento * 100)}
                </Td>
                <Td className="w-32">
                  <Barra valor={f.rendimiento} max={maxRend} tono={f.alerta ? "rojo" : "verde"} />
                </Td>
                <Td alineado="der">
                  <span className={f.desviacion < 0 ? "text-rojo" : "text-verde"}>
                    {f.desviacion > 0 ? "+" : ""}
                    {pct(f.desviacion)}
                  </span>
                </Td>
                <Td alineado="centro">
                  <Etiqueta tono={f.alerta ? "rojo" : f.desviacion < 0 ? "ambar" : "verde"} solido={f.alerta}>
                    {f.alerta ? "Revisar" : f.desviacion < 0 ? "Vigilar" : "Normal"}
                  </Etiqueta>
                </Td>
              </tr>
            ))}
          </tbody>
        </Tabla>
      </Tarjeta>

      <Tarjeta
        titulo="Tambos con rendimiento bajo"
        subtitulo="Cuajadas individuales por debajo del umbral, para ir al caso concreto"
      >
        {sospechosas.length === 0 ? (
          <Vacio>Ningún tambo del periodo quedó debajo del umbral.</Vacio>
        ) : (
          <Tabla>
            <thead>
              <tr>
                <Th>Folio</Th>
                <Th>Fecha</Th>
                <Th>Lechero</Th>
                <Th alineado="der">Litros</Th>
                <Th alineado="der">Kilos</Th>
                <Th alineado="der">kg/100 L</Th>
                <Th alineado="der">Kilos faltantes</Th>
                <Th>Nota</Th>
              </tr>
            </thead>
            <tbody>
              {sospechosas.map(({ c, co }) => {
                const faltante = Math.max(0, c.litros * general - co.kilos_totales);
                return (
                  <tr key={c.id} data-estado="alerta">
                    <Td fuerte>{c.folio}</Td>
                    <Td>{fechaConDia(c.fecha)}</Td>
                    <Td>{nombreProveedor(state, c.proveedor_id)}</Td>
                    <Td alineado="der">{numero(c.litros)}</Td>
                    <Td alineado="der">{numero(co.kilos_totales)}</Td>
                    <Td alineado="der">
                      <Etiqueta tono="rojo">{numero2(co.rendimiento * 100)}</Etiqueta>
                    </Td>
                    <Td alineado="der">{numero2(faltante)}</Td>
                    <Td className="text-xs text-suave">{c.nota ?? ""}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Tabla>
        )}
      </Tarjeta>

      <Aviso tono="azul" titulo="Cómo leer esto">
        El sistema compara los kilos que salieron de cada tambo contra el promedio histórico del propio
        negocio. Un tambo que rinde siempre menos indica leche rebajada con agua. Es la evidencia
        para negociar el precio, descontar o dejar de comprarle a ese proveedor.
      </Aviso>
    </Pagina>
  );
}
