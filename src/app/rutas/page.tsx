"use client";

import { useRouter } from "next/navigation";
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
import { cargaSugerida, nombreProducto, pedidosDelDia } from "@/lib/calc";
import { fechaConDia, fromISO, hoyISO } from "@/lib/dates";
import { diaTexto, numero, numero2, pesos, pesosCortos } from "@/lib/format";
import { useDatos } from "@/lib/store";
import type { DiaRuta } from "@/lib/types";

export default function Rutas() {
  const { state, listo, acciones } = useDatos();
  const router = useRouter();
  const hoy = hoyISO();
  const dow = fromISO(hoy).getDay();
  const [dia, setDia] = useState<DiaRuta>(dow <= 2 || dow > 6 ? "martes" : "sabado");
  const [fecha, setFecha] = useState(hoy);
  const [repartidor, setRepartidor] = useState("Ramón");
  const [ajuste, setAjuste] = useState<Record<string, string>>({});
  const [abriendo, setAbriendo] = useState(false);

  const pedidos = useMemo(() => pedidosDelDia(state, dia), [state, dia]);
  const carga = useMemo(() => cargaSugerida(state, dia), [state, dia]);
  const clientes = useMemo(
    () => state.clientes.filter((c) => c.activo && c.dias.includes(dia)).sort((a, b) => a.orden - b.orden),
    [state.clientes, dia],
  );

  const despachoAbierto = state.despachos.find((d) => d.estado !== "cerrado");

  /** Nunca se propone subir mas de lo que hay fisicamente en bodega. */
  const porDefecto = (producto_id: string, sugerido: number, disponible: number) =>
    Number(ajuste[producto_id] ?? Math.min(sugerido, Math.max(0, disponible)));

  if (!listo) {
    return (
      <Pagina titulo="Rutas y pedidos">
        <Vacio>Cargando información...</Vacio>
      </Pagina>
    );
  }

  const valorPedido = pedidos.reduce((s, p) => s + p.importe, 0);
  const faltantes = carga.filter((c) => c.faltante > 0);

  async function abrir() {
    setAbriendo(true);
    try {
      await acciones.abrirDespacho({
        fecha,
        dia,
        repartidor,
        lineas: carga.map((c) => ({
          producto_id: c.producto_id,
          cargado: porDefecto(c.producto_id, c.sugerido, c.disponible),
        })),
      });
      router.push("/despacho");
    } finally {
      setAbriendo(false);
    }
  }

  return (
    <Pagina
      titulo="Planeación de la ruta"
      descripcion="El sistema arma el pedido de cada tienda y dice cuánto subir a la camioneta."
      acciones={
        <>
          {(["martes", "sabado"] as const).map((d) => (
            <Boton key={d} variante={dia === d ? "primario" : "secundario"} onClick={() => setDia(d)}>
              Ruta del {diaTexto(d)}
            </Boton>
          ))}
          <Boton variante="secundario" onClick={() => window.print()}>
            Imprimir hoja
          </Boton>
        </>
      }
    >
      <Lecturas>
        <Indicador etiqueta="Paradas" valor={numero(clientes.length)}
          tono="azul"
        />
        <Indicador etiqueta="Líneas de pedido" valor={numero(pedidos.length)} />
        <Indicador etiqueta="Valor del pedido" valor={pesosCortos(valorPedido)}
          tono="verde"
        />
        <Indicador
          etiqueta="Producto a subir"
          valor={`${numero(carga.reduce((s, c) => s + c.sugerido, 0))} u`}
          detalle="Pedido + 10% de reserva"
          tono={faltantes.length > 0 ? "rojo" : "ambar"}
        />
      </Lecturas>

      {despachoAbierto && (
        <Aviso tono="ambar" titulo="Ya hay una ruta abierta">
          La ruta del {diaTexto(despachoAbierto.dia)} del {fechaConDia(despachoAbierto.fecha)} todavía no se cierra.
          Ciérrala en Despacho y cuadre antes de abrir otra.
        </Aviso>
      )}

      {faltantes.length > 0 && (
        <Aviso tono="rojo" titulo="No alcanza el inventario">
          <ul>
            {faltantes.map((c) => (
              <li key={c.producto_id}>
                {nombreProducto(state, c.producto_id)}: hay {numero2(c.disponible)} y se necesitan{" "}
                {numero2(c.sugerido)}. Faltan {numero2(c.faltante)}.
              </li>
            ))}
          </ul>
        </Aviso>
      )}

      <Tarjeta
        titulo="Carga de la camioneta"
        subtitulo="Cantidad sugerida; se puede ajustar antes de abrir la ruta"
      >
        {carga.length === 0 ? (
          <Vacio>No hay pedidos configurados para la ruta del {diaTexto(dia)}.</Vacio>
        ) : (
          <>
            <Tabla>
              <thead>
                <tr>
                  <Th>Producto</Th>
                  <Th alineado="der">Pedido del día</Th>
                  <Th alineado="der">Sugerido</Th>
                  <Th alineado="der">En bodega</Th>
                  <Th alineado="der">Subir</Th>
                </tr>
              </thead>
              <tbody>
                {carga.map((c) => (
                  <tr key={c.producto_id} data-estado={c.faltante > 0 ? "alerta" : undefined}>
                    <Td fuerte>{nombreProducto(state, c.producto_id)}</Td>
                    <Td alineado="der">{numero2(c.pedido)}</Td>
                    <Td alineado="der">{numero2(c.sugerido)}</Td>
                    <Td alineado="der">
                      <span className={c.faltante > 0 ? "font-semibold text-rojo" : ""}>
                        {numero2(c.disponible)}
                      </span>
                    </Td>
                    <Td alineado="der" className="w-28">
                      <Entrada
                        type="number"
                        min="0"
                        step="0.5"
                        className="text-right"
                        value={
                          ajuste[c.producto_id] ??
                          String(Math.min(c.sugerido, Math.max(0, c.disponible)))
                        }
                        onChange={(e) => setAjuste({ ...ajuste, [c.producto_id]: e.target.value })}
                      />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Tabla>

            <div className="mt-5 grid gap-3 border-t border-regla pt-4 sm:grid-cols-4">
              <Campo etiqueta="Fecha de salida">
                <Entrada type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
              </Campo>
              <Campo etiqueta="Repartidor">
                <Seleccion value={repartidor} onChange={(e) => setRepartidor(e.target.value)}>
                  <option>Ramón</option>
                  <option>Ramón y Adriana</option>
                  <option>Repartidor nuevo</option>
                </Seleccion>
              </Campo>
              <div className="flex items-end sm:col-span-2">
                <Boton onClick={abrir} deshabilitado={abriendo || Boolean(despachoAbierto)}>
                  {abriendo ? "Abriendo..." : "Abrir ruta y cargar camioneta"}
                </Boton>
              </div>
            </div>
          </>
        )}
      </Tarjeta>

      <Tarjeta titulo={`Pedido por tienda — ruta del ${diaTexto(dia)}`} subtitulo="Hoja que se entrega al repartidor">
        {clientes.length === 0 ? (
          <Vacio>No hay clientes asignados a este día.</Vacio>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {clientes.map((c, i) => {
              const suyos = pedidos.filter((p) => p.cliente_id === c.id);
              const total = suyos.reduce((s, p) => s + p.importe, 0);
              return (
                <div key={c.id} className="rounded-[5px] border border-regla p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">
                        {i + 1}. {c.nombre}
                      </p>
                      <p className="text-xs text-suave">
                        {c.contacto}, {c.telefono}
                      </p>
                      <p className="text-xs text-suave">{c.direccion}</p>
                    </div>
                    <Etiqueta tono="verde">{pesos(total)}</Etiqueta>
                  </div>
                  {suyos.length === 0 ? (
                    <p className="mt-3 text-xs text-suave">Sin pedido fijo. Se vende lo que pida.</p>
                  ) : (
                    <ul className="mt-3 space-y-1 text-sm">
                      {suyos.map((p) => (
                        <li key={p.producto_id} className="flex justify-between">
                          <span>
                            {numero(p.cantidad)} × {nombreProducto(state, p.producto_id)}
                          </span>
                          <span className="num text-suave">{pesos(p.precio)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Tarjeta>
    </Pagina>
  );
}
