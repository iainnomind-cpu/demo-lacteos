"use client";

import { useMemo, useState } from "react";
import {
  Aviso,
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
import { liquidacionSemana, nombreProveedor } from "@/lib/calc";
import { addDays, fechaCorta, hoyISO, nombreDia } from "@/lib/dates";
import { litros, numero, pesos, pesosCortos } from "@/lib/format";
import { useDatos } from "@/lib/store";

export default function Liquidacion() {
  const { state, listo, acciones } = useDatos();
  const [semana, setSemana] = useState(-1); // la semana pasada es la que se paga
  const ref = addDays(hoyISO(), semana * 7);

  const liq = useMemo(() => liquidacionSemana(state, ref), [state, ref]);
  const [pagando, setPagando] = useState(false);

  if (!listo) {
    return (
      <Pagina titulo="Liquidación semanal">
        <Vacio>Cargando información...</Vacio>
      </Pagina>
    );
  }

  const conEntregas = liq.filas.filter((f) => f.entregas > 0);
  const todoPagado = conEntregas.length > 0 && conEntregas.every((f) => f.pagada);
  const dias = Array.from({ length: 7 }, (_, i) => addDays(liq.desde, i));

  return (
    <Pagina
      titulo="Liquidación semanal de leche"
      descripcion="Esto es lo que se le paga a cada lechero al cierre de la semana. Se puede imprimir y entregar como comprobante."
      acciones={
        <>
          <Boton variante="secundario" onClick={() => setSemana((s) => s - 1)}>
            Semana anterior
          </Boton>
          <Boton
            variante="secundario"
            onClick={() => setSemana((s) => s + 1)}
            deshabilitado={semana >= 0}
          >
            Siguiente
          </Boton>
          <Boton variante="secundario" onClick={() => window.print()}>
            Imprimir
          </Boton>
          <Boton
            onClick={async () => {
              setPagando(true);
              try {
                await acciones.marcarSemanaPagada(liq.desde, liq.hasta);
              } finally {
                setPagando(false);
              }
            }}
            deshabilitado={todoPagado || conEntregas.length === 0 || pagando}
          >
            {todoPagado ? "Semana pagada" : pagando ? "Registrando..." : "Marcar como pagada"}
          </Boton>
        </>
      }
    >
      <Lecturas>
        <Indicador
          etiqueta="Periodo"
          valor={`${fechaCorta(liq.desde)} — ${fechaCorta(liq.hasta)}`}
          detalle="Lunes a domingo"
        />
        <Indicador
          etiqueta="Litros del periodo"
          valor={litros(conEntregas.reduce((s, f) => s + f.litros, 0))}
          tono="azul"
        />
        <Indicador etiqueta="Total a pagar" valor={pesosCortos(liq.total)}
          tono="ambar"
        />
      </Lecturas>

      {conEntregas.length === 0 ? (
        <Vacio>No hubo acopio en esta semana.</Vacio>
      ) : (
        <>
          <Tarjeta titulo="Resumen por lechero">
            <Tabla>
              <thead>
                <tr>
                  <Th>Lechero</Th>
                  {dias.map((d) => (
                    <Th key={d} alineado="der">
                      {nombreDia(d).slice(0, 3)}
                    </Th>
                  ))}
                  <Th alineado="der">Litros</Th>
                  <Th alineado="der">Importe</Th>
                  <Th alineado="centro">Estado</Th>
                </tr>
              </thead>
              <tbody>
                {conEntregas.map((f) => (
                  <tr key={f.proveedor_id}>
                    <Td fuerte>{nombreProveedor(state, f.proveedor_id)}</Td>
                    {dias.map((d) => {
                      const v = f.por_dia.filter((x) => x.fecha === d).reduce((s, x) => s + x.litros, 0);
                      return (
                        <Td key={d} alineado="der">
                          {v > 0 ? numero(v) : <span className="text-regla">—</span>}
                        </Td>
                      );
                    })}
                    <Td alineado="der" fuerte>
                      {numero(f.litros)}
                    </Td>
                    <Td alineado="der" fuerte>
                      {pesos(f.importe)}
                    </Td>
                    <Td alineado="centro">
                      <Etiqueta tono={f.pagada ? "verde" : "ambar"}>
                        {f.pagada ? "Pagada" : "Por pagar"}
                      </Etiqueta>
                    </Td>
                  </tr>
                ))}
                <tr className="bg-tinte">
                  <Td fuerte>Total</Td>
                  {dias.map((d) => (
                    <Td key={d} alineado="der" fuerte>
                      {numero(
                        conEntregas.reduce(
                          (s, f) => s + f.por_dia.filter((x) => x.fecha === d).reduce((t, x) => t + x.litros, 0),
                          0,
                        ),
                      )}
                    </Td>
                  ))}
                  <Td alineado="der" fuerte>
                    {numero(conEntregas.reduce((s, f) => s + f.litros, 0))}
                  </Td>
                  <Td alineado="der" fuerte>
                    {pesos(liq.total)}
                  </Td>
                  <Td></Td>
                </tr>
              </tbody>
            </Tabla>
          </Tarjeta>

          <div className="grid gap-4 md:grid-cols-2">
            {conEntregas.map((f) => (
              <div key={f.proveedor_id} className="rounded-md border border-regla bg-panel p-5">
                <div className="flex items-start justify-between gap-3 border-b border-dashed border-regla pb-3">
                  <div>
                    <p className="text-xs text-suave">Comprobante de liquidación</p>
                    <p className="text-base font-semibold">{nombreProveedor(state, f.proveedor_id)}</p>
                    <p className="text-xs text-suave">
                      Semana {fechaCorta(f.por_dia[0]?.fecha ?? liq.desde)} — {fechaCorta(liq.hasta)}
                    </p>
                  </div>
                  <Etiqueta tono={f.pagada ? "verde" : "ambar"}>
                    {f.pagada ? "Pagada" : "Por pagar"}
                  </Etiqueta>
                </div>
                <ul className="mt-3 space-y-1 text-sm">
                  {f.por_dia.map((d) => (
                    <li key={d.fecha} className="flex justify-between">
                      <span className="text-suave">
                        {nombreDia(d.fecha)} {fechaCorta(d.fecha)}
                      </span>
                      <span className="num">{numero(d.litros)} L</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 border-t border-regla pt-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-suave">Litros</span>
                    <span className="num font-medium">{numero(f.litros)} L</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-suave">Precio por litro</span>
                    <span className="num font-medium">
                      {pesos(f.litros > 0 ? f.importe / f.litros : 0)}
                    </span>
                  </div>
                  <div className="mt-1 flex justify-between border-t border-regla pt-1 text-base">
                    <span className="font-semibold">Total</span>
                    <span className="num font-semibold">{pesos(f.importe)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <Aviso tono="azul">
            El comprobante se imprime o se manda por WhatsApp al lechero. Al marcar la semana como
            pagada, las entregas quedan bloqueadas.
          </Aviso>
        </>
      )}
    </Pagina>
  );
}
