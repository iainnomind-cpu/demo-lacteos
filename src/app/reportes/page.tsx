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
  Semaforo,
  Tabla,
  Tarjeta,
  Td,
  Th,
  Vacio,
} from "@/components/ui";
import {
  balanceSemanal,
  liquidacionSemana,
  nombreProducto,
  ventasPorCliente,
  ventasPorProducto,
} from "@/lib/calc";
import { addDays, fechaCorta, hoyISO, rangoSemanaTexto } from "@/lib/dates";
import { kilos, litros, numero, pct, pesos, pesosCortos } from "@/lib/format";
import { useDatos } from "@/lib/store";

export default function Reportes() {
  const { state, listo, acciones, conexion } = useDatos();
  const [semana, setSemana] = useState(0);
  const ref = addDays(hoyISO(), semana * 7);
  const refAnterior = addDays(ref, -7);

  const balance = useMemo(() => balanceSemanal(state, ref), [state, ref]);
  const anterior = useMemo(() => balanceSemanal(state, refAnterior), [state, refAnterior]);
  const porProducto = useMemo(
    () => ventasPorProducto(state, balance.desde, balance.hasta),
    [state, balance.desde, balance.hasta],
  );
  const porCliente = useMemo(
    () => ventasPorCliente(state, balance.desde, balance.hasta),
    [state, balance.desde, balance.hasta],
  );
  const liq = useMemo(() => liquidacionSemana(state, ref), [state, ref]);

  const produccion = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of state.cuajadas.filter((x) => x.fecha >= balance.desde && x.fecha <= balance.hasta)) {
      for (const l of c.productos) m.set(l.producto_id, (m.get(l.producto_id) ?? 0) + l.kilos);
    }
    return m;
  }, [state.cuajadas, balance.desde, balance.hasta]);

  if (!listo) {
    return (
      <Pagina titulo="Balance semanal">
        <Vacio>Cargando información...</Vacio>
      </Pagina>
    );
  }

  const variacion = (actual: number, previo: number) =>
    previo > 0 ? ((actual - previo) / previo) * 100 : 0;

  const maxVenta = Math.max(1, ...porProducto.map((f) => f.importe));
  const maxCliente = Math.max(1, ...porCliente.map((f) => f.importe));

  return (
    <Pagina
      titulo="Balance semanal"
      descripcion={`Resultado del negocio en la semana del ${rangoSemanaTexto(ref)}. El corte es semanal porque así se paga la leche.`}
      acciones={
        <>
          <Boton variante="secundario" onClick={() => setSemana((s) => s - 1)}>
            Semana anterior
          </Boton>
          <Boton variante="secundario" onClick={() => setSemana(0)} deshabilitado={semana === 0}>
            Semana actual
          </Boton>
          <Boton variante="secundario" onClick={() => setSemana((s) => s + 1)} deshabilitado={semana >= 0}>
            Siguiente
          </Boton>
          <Boton variante="secundario" onClick={() => window.print()}>
            Imprimir
          </Boton>
        </>
      }
    >
      <Lecturas>
        <Indicador
          etiqueta="Venta total"
          valor={pesosCortos(balance.venta_total)}
          detalle={`${pct(variacion(balance.venta_total, anterior.venta_total))} vs semana anterior`}
          tono="verde"
        />
        <Indicador
          etiqueta="Compra de leche (efectivo)"
          valor={pesosCortos(balance.costo_leche)}
          detalle={litros(balance.litros_acopiados)}
          tono="azul"
        />
        <Indicador
          etiqueta="Gastos de operación"
          valor={pesosCortos(balance.gastos_operacion)}
          tono="ambar"
        />
        <Indicador
          etiqueta="Utilidad"
          valor={pesosCortos(balance.utilidad)}
          detalle={`Margen ${pct(balance.margen_pct)}`}
          tono={balance.utilidad >= 0 ? "verde" : "rojo"}
        />
      </Lecturas>

      <Tarjeta titulo="Estado de resultados de la semana">
        <Tabla>
          <thead>
            <tr>
              <Th>Concepto</Th>
              <Th alineado="der">Esta semana</Th>
              <Th alineado="der">Semana anterior</Th>
              <Th alineado="der">Variacion</Th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <Td fuerte>Venta en ruta</Td>
              <Td alineado="der">{pesos(balance.venta_ruta)}</Td>
              <Td alineado="der">{pesos(anterior.venta_ruta)}</Td>
              <Td alineado="der">{pct(variacion(balance.venta_ruta, anterior.venta_ruta))}</Td>
            </tr>
            <tr>
              <Td fuerte>Venta en changüí</Td>
              <Td alineado="der">{pesos(balance.venta_changui)}</Td>
              <Td alineado="der">{pesos(anterior.venta_changui)}</Td>
              <Td alineado="der">{pct(variacion(balance.venta_changui, anterior.venta_changui))}</Td>
            </tr>
            <tr className="bg-tinte">
              <Td fuerte>Ingreso total</Td>
              <Td alineado="der" fuerte>
                {pesos(balance.venta_total)}
              </Td>
              <Td alineado="der">{pesos(anterior.venta_total)}</Td>
              <Td alineado="der">{pct(variacion(balance.venta_total, anterior.venta_total))}</Td>
            </tr>
            <tr>
              <Td fuerte>Costo de lo vendido</Td>
              <Td alineado="der">− {pesos(balance.costo_vendido)}</Td>
              <Td alineado="der">− {pesos(anterior.costo_vendido)}</Td>
              <Td alineado="der">{pct(variacion(balance.costo_vendido, anterior.costo_vendido))}</Td>
            </tr>
            <tr>
              <Td fuerte>Gastos de ruta, nómina y servicios</Td>
              <Td alineado="der">− {pesos(balance.gastos_operacion)}</Td>
              <Td alineado="der">− {pesos(anterior.gastos_operacion)}</Td>
              <Td alineado="der">{pct(variacion(balance.gastos_operacion, anterior.gastos_operacion))}</Td>
            </tr>
            <tr className="bg-verde-tenue">
              <Td fuerte>Utilidad de la semana</Td>
              <Td alineado="der" fuerte>
                {pesos(balance.utilidad)}
              </Td>
              <Td alineado="der">{pesos(anterior.utilidad)}</Td>
              <Td alineado="der">{pct(variacion(balance.utilidad, anterior.utilidad))}</Td>
            </tr>
          </tbody>
        </Tabla>
        <p className="mt-3 text-xs text-suave">
          El costo de lo vendido es el costo real de las cuajadas (leche mas insumos) aplicado a los kilos
          que si se vendieron. La compra de leche de la semana fue de {pesos(balance.costo_leche)} por{" "}
          {litros(balance.litros_acopiados)}: esa es la salida de efectivo, y la parte que no se vendió
          queda como inventario en bodega, no como perdida.
        </p>
      </Tarjeta>

      <div className="grid gap-6 lg:grid-cols-2">
        <Tarjeta titulo="Producción contra venta" subtitulo="Kilos producidos y kilos vendidos por producto">
          <Tabla>
            <thead>
              <tr>
                <Th>Producto</Th>
                <Th alineado="der">Producido</Th>
                <Th alineado="der">Vendido</Th>
                <Th alineado="der">Diferencia</Th>
              </tr>
            </thead>
            <tbody>
              {state.productos.map((p) => {
                const prod = produccion.get(p.id) ?? 0;
                const vend = porProducto.find((x) => x.producto_id === p.id)?.cantidad ?? 0;
                const dif = prod - vend;
                return (
                  <tr key={p.id}>
                    <Td fuerte>{p.nombre}</Td>
                    <Td alineado="der">{numero(prod)}</Td>
                    <Td alineado="der">{numero(vend)}</Td>
                    <Td alineado="der">
                      <Etiqueta tono={dif >= 0 ? "verde" : "ambar"}>{numero(dif)}</Etiqueta>
                    </Td>
                  </tr>
                );
              })}
              <tr className="bg-tinte">
                <Td fuerte>Total</Td>
                <Td alineado="der" fuerte>
                  {kilos(balance.kilos_producidos)}
                </Td>
                <Td alineado="der" fuerte>
                  {kilos(porProducto.reduce((s, f) => s + f.cantidad, 0))}
                </Td>
                <Td></Td>
              </tr>
            </tbody>
          </Tabla>
        </Tarjeta>

        <Tarjeta titulo="Margen por producto" subtitulo="Precio cobrado contra costo real de producción">
          {porProducto.length === 0 ? (
            <Vacio>Sin ventas en la semana.</Vacio>
          ) : (
            <Tabla>
              <thead>
                <tr>
                  <Th>Producto</Th>
                  <Th alineado="der">Venta</Th>
                  <Th alineado="der">Costo</Th>
                  <Th alineado="der">Margen</Th>
                  <Th></Th>
                </tr>
              </thead>
              <tbody>
                {porProducto.map((f) => (
                  <tr key={f.producto_id}>
                    <Td fuerte>{nombreProducto(state, f.producto_id)}</Td>
                    <Td alineado="der">{pesosCortos(f.importe)}</Td>
                    <Td alineado="der">{pesosCortos(f.costo)}</Td>
                    <Td alineado="der">
                      <Etiqueta tono={f.margen_pct >= 25 ? "verde" : f.margen_pct >= 10 ? "ambar" : "rojo"}>
                        {pct(f.margen_pct)}
                      </Etiqueta>
                    </Td>
                    <Td className="w-24">
                      <Barra valor={f.importe} max={maxVenta} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Tabla>
          )}
        </Tarjeta>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Tarjeta titulo="Venta por cliente">
          {porCliente.length === 0 ? (
            <Vacio>Sin ventas en la semana.</Vacio>
          ) : (
            <Tabla>
              <thead>
                <tr>
                  <Th>Cliente</Th>
                  <Th alineado="der">Tickets</Th>
                  <Th alineado="der">Venta</Th>
                  <Th></Th>
                </tr>
              </thead>
              <tbody>
                {porCliente.map((f) => (
                  <tr key={f.cliente_id ?? "changui"}>
                    <Td fuerte>{f.nombre}</Td>
                    <Td alineado="der">{f.tickets}</Td>
                    <Td alineado="der" fuerte>
                      {pesosCortos(f.importe)}
                    </Td>
                    <Td className="w-24">
                      <Barra valor={f.importe} max={maxCliente} tono="azul" />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Tabla>
          )}
        </Tarjeta>

        <Tarjeta titulo="Pago de leche de la semana" subtitulo={`${fechaCorta(liq.desde)} al ${fechaCorta(liq.hasta)}`}>
          <Tabla>
            <thead>
              <tr>
                <Th>Lechero</Th>
                <Th alineado="der">Litros</Th>
                <Th alineado="der">Importe</Th>
                <Th alineado="centro">Estado</Th>
              </tr>
            </thead>
            <tbody>
              {liq.filas
                .filter((f) => f.entregas > 0)
                .map((f) => (
                  <tr key={f.proveedor_id}>
                    <Td fuerte>{state.proveedores.find((p) => p.id === f.proveedor_id)?.nombre}</Td>
                    <Td alineado="der">{numero(f.litros)}</Td>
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
                <Td alineado="der" fuerte>
                  {numero(liq.filas.reduce((s, f) => s + f.litros, 0))}
                </Td>
                <Td alineado="der" fuerte>
                  {pesos(liq.total)}
                </Td>
                <Td></Td>
              </tr>
            </tbody>
          </Tabla>
        </Tarjeta>
      </div>

      <Lecturas>
        <Indicador etiqueta="Merma de la semana" valor={kilos(balance.merma_kg)} tono={balance.merma_kg > 0 ? "rojo" : "verde"} />
        <Indicador
          etiqueta="Rendimiento global"
          valor={`${numero(
            balance.litros_acopiados > 0 ? (balance.kilos_producidos / balance.litros_acopiados) * 100 : 0,
          )} kg / 100 L`}
          tono="azul"
        />
        <Indicador
          etiqueta="Costo de leche por kilo producido"
          valor={pesos(balance.kilos_producidos > 0 ? balance.costo_leche / balance.kilos_producidos : 0)}
          tono="ambar"
        />
      </Lecturas>

      <Tarjeta
        titulo="Dónde están guardados los datos"
        subtitulo="El sistema guarda siempre en este equipo. La nube, si la hay, es respaldo."
      >
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <p className="text-[12.5px] font-medium text-suave">En este equipo</p>
            <div className="mt-1.5">
              <Semaforo tono="verde">Siempre, con o sin internet</Semaforo>
            </div>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-suave">
              Toda captura se guarda al instante en la base local y se conserva al cerrar la
              aplicación. No hay nada que esperar ni que reintentar.
            </p>
          </div>

          <div>
            <p className="text-[12.5px] font-medium text-suave">Respaldo en la nube</p>
            <div className="mt-1.5">
              {!conexion.hayNube ? (
                <Semaforo tono="ambar">Sin configurar</Semaforo>
              ) : !conexion.enLinea ? (
                <Semaforo tono="ambar">Sin conexión ahora</Semaforo>
              ) : conexion.pendientes > 0 ? (
                <Semaforo tono="ambar">{`${conexion.pendientes} cambios por subir`}</Semaforo>
              ) : (
                <Semaforo tono="verde">Al día</Semaforo>
              )}
            </div>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-suave">
              {!conexion.hayNube
                ? "El sistema funciona completo así. Al configurar un respaldo, lo ya capturado se sube entero la primera vez que haya señal."
                : conexion.ultima
                  ? `Última subida: ${conexion.ultima.slice(0, 10)}`
                  : "Todavía no se ha subido nada."}
            </p>
            {conexion.hayNube && (
              <div className="mt-3 flex flex-wrap gap-2">
                <Boton
                  variante="secundario"
                  onClick={() => void acciones.sincronizar()}
                  deshabilitado={!conexion.enLinea || conexion.sincronizando}
                >
                  {conexion.sincronizando ? "Subiendo..." : "Respaldar ahora"}
                </Boton>
                <Boton
                  variante="secundario"
                  onClick={() => void acciones.traerDeLaNube()}
                  deshabilitado={!conexion.enLinea || conexion.sincronizando}
                >
                  Traer el respaldo a este equipo
                </Boton>
              </div>
            )}
            {conexion.aviso && (
              <p className="mt-2 text-[12.5px] text-rojo">{conexion.aviso}</p>
            )}
          </div>
        </div>

        <div className="mt-5 border-t border-regla pt-4">
          <Boton variante="peligro" onClick={acciones.reiniciarDemo}>
            Reiniciar datos de la demo
          </Boton>
          <p className="mt-2 text-[12px] text-suave">
            Borra lo capturado en este equipo y regresa a los datos de demostración.
          </p>
        </div>
      </Tarjeta>
    </Pagina>
  );
}
