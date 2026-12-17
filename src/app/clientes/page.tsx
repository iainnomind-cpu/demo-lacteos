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
import { nombreProducto, precioEfectivo, ventasPorCliente } from "@/lib/calc";
import { addDays, hoyISO } from "@/lib/dates";
import { diaTexto, numero, pesos, pesosCortos } from "@/lib/format";
import { useDatos } from "@/lib/store";
import type { DiaRuta } from "@/lib/types";

export default function Clientes() {
  const { state, listo, acciones } = useDatos();
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const [mostrarAlta, setMostrarAlta] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const [nuevo, setNuevo] = useState({
    nombre: "",
    contacto: "",
    direccion: "",
    poblacion: "Tamazula",
    telefono: "",
    lat: "",
    lng: "",
    martes: false,
    sabado: true,
    nota: "",
  });

  const [precio, setPrecio] = useState({ producto_id: "", valor: "" });
  const [pedido, setPedido] = useState({ producto_id: "", cantidad: "", dia: "sabado" as DiaRuta });

  const ranking = useMemo(
    () => ventasPorCliente(state, addDays(hoyISO(), -28), hoyISO()),
    [state],
  );

  const cliente = state.clientes.find((c) => c.id === seleccion) ?? null;

  if (!listo) {
    return (
      <Pagina titulo="Clientes">
        <Vacio>Cargando información...</Vacio>
      </Pagina>
    );
  }

  async function altaCliente() {
    const dias: DiaRuta[] = [];
    if (nuevo.martes) dias.push("martes");
    if (nuevo.sabado) dias.push("sabado");
    await acciones.agregarCliente({
      nombre: nuevo.nombre,
      contacto: nuevo.contacto,
      direccion: nuevo.direccion,
      poblacion: nuevo.poblacion,
      telefono: nuevo.telefono,
      lat: Number(nuevo.lat) || 19.6751,
      lng: Number(nuevo.lng) || -103.2522,
      dias,
      orden: state.clientes.length + 1,
      nota: nuevo.nota || undefined,
    });
    setMensaje(`Cliente ${nuevo.nombre} dado de alta.`);
    setMostrarAlta(false);
    setNuevo({ ...nuevo, nombre: "", contacto: "", direccion: "", telefono: "", lat: "", lng: "", nota: "" });
  }

  function ubicacionActual() {
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setNuevo((n) => ({
        ...n,
        lat: pos.coords.latitude.toFixed(6),
        lng: pos.coords.longitude.toFixed(6),
      }));
    });
  }

  return (
    <Pagina
      titulo="Clientes"
      descripcion="Lo que hoy solo está en la cabeza de Ramón: quién recibe, dónde está la tienda, a qué precio compra y qué lleva siempre."
      acciones={
        <Boton onClick={() => setMostrarAlta((v) => !v)}>
          {mostrarAlta ? "Cancelar" : "Nuevo cliente"}
        </Boton>
      }
    >
      <Lecturas>
        <Indicador etiqueta="Clientes activos" valor={numero(state.clientes.filter((c) => c.activo).length)} />
        <Indicador
          etiqueta="Ruta martes"
          valor={numero(state.clientes.filter((c) => c.dias.includes("martes")).length)}
          tono="azul"
        />
        <Indicador
          etiqueta="Ruta sábado"
          valor={numero(state.clientes.filter((c) => c.dias.includes("sabado")).length)}
          tono="azul"
        />
        <Indicador
          etiqueta="Precios especiales"
          valor={numero(state.precios_cliente.length)}
          detalle="Convenios por cliente"
          tono="ambar"
        />
      </Lecturas>

      {mensaje && <Aviso tono="verde">{mensaje}</Aviso>}

      {mostrarAlta && (
        <Tarjeta titulo="Alta de cliente" subtitulo="La ubicación se captura con el celular en la primera visita">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Campo etiqueta="Nombre de la tienda">
              <Entrada value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} />
            </Campo>
            <Campo etiqueta="Persona que recibe">
              <Entrada value={nuevo.contacto} onChange={(e) => setNuevo({ ...nuevo, contacto: e.target.value })} />
            </Campo>
            <Campo etiqueta="Teléfono (WhatsApp)">
              <Entrada value={nuevo.telefono} onChange={(e) => setNuevo({ ...nuevo, telefono: e.target.value })} />
            </Campo>
            <Campo etiqueta="Dirección" className="sm:col-span-2">
              <Entrada value={nuevo.direccion} onChange={(e) => setNuevo({ ...nuevo, direccion: e.target.value })} />
            </Campo>
            <Campo etiqueta="Población">
              <Entrada value={nuevo.poblacion} onChange={(e) => setNuevo({ ...nuevo, poblacion: e.target.value })} />
            </Campo>
            <Campo etiqueta="Latitud">
              <Entrada value={nuevo.lat} onChange={(e) => setNuevo({ ...nuevo, lat: e.target.value })} />
            </Campo>
            <Campo etiqueta="Longitud">
              <Entrada value={nuevo.lng} onChange={(e) => setNuevo({ ...nuevo, lng: e.target.value })} />
            </Campo>
            <div className="flex items-end">
              <Boton variante="secundario" onClick={ubicacionActual}>
                Usar mi ubicacion
              </Boton>
            </div>
            <Campo etiqueta="Días de ruta">
              <div className="flex gap-4 py-2 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={nuevo.martes}
                    onChange={(e) => setNuevo({ ...nuevo, martes: e.target.checked })}
                  />
                  Martes
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={nuevo.sabado}
                    onChange={(e) => setNuevo({ ...nuevo, sabado: e.target.checked })}
                  />
                  Sabado
                </label>
              </div>
            </Campo>
            <Campo etiqueta="Nota" className="sm:col-span-2">
              <Entrada value={nuevo.nota} onChange={(e) => setNuevo({ ...nuevo, nota: e.target.value })} />
            </Campo>
          </div>
          <div className="mt-4">
            <Boton onClick={altaCliente} deshabilitado={!nuevo.nombre || !nuevo.direccion}>
              Guardar cliente
            </Boton>
          </div>
        </Tarjeta>
      )}

      <Tarjeta titulo="Cartera" subtitulo="Da clic en un cliente para ver y editar su convenio">
        <Tabla>
          <thead>
            <tr>
              <Th>Tienda</Th>
              <Th>Recibe</Th>
              <Th>Dirección</Th>
              <Th>Días</Th>
              <Th alineado="der">Pedido fijo</Th>
              <Th alineado="der">Venta 4 semanas</Th>
            </tr>
          </thead>
          <tbody>
            {state.clientes.map((c) => {
              const pedidos = state.pedidos_recurrentes.filter((p) => p.cliente_id === c.id);
              const venta = ranking.find((r) => r.cliente_id === c.id)?.importe ?? 0;
              return (
                <tr
                  key={c.id}
                  onClick={() => setSeleccion(seleccion === c.id ? null : c.id)}
                  className={`cursor-pointer hover:bg-tinte ${seleccion === c.id ? "bg-verde-tenue" : ""}`}
                >
                  <Td fuerte>
                    {c.nombre}
                    <span className="block text-xs font-normal text-suave">{c.poblacion}</span>
                  </Td>
                  <Td>
                    {c.contacto}
                    <span className="block text-xs text-suave">{c.telefono}</span>
                  </Td>
                  <Td className="max-w-56 text-xs text-suave">{c.direccion}</Td>
                  <Td>
                    <div className="flex gap-1">
                      {c.dias.map((d) => (
                        <Etiqueta key={d} tono={d === "martes" ? "azul" : "verde"}>
                          {diaTexto(d)}
                        </Etiqueta>
                      ))}
                    </div>
                  </Td>
                  <Td alineado="der">{pedidos.length} lineas</Td>
                  <Td alineado="der" fuerte>
                    {pesosCortos(venta)}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Tabla>
      </Tarjeta>

      {cliente && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Tarjeta
            titulo={`Pedido fijo de ${cliente.nombre}`}
            subtitulo="Esto es lo que el repartidor debe llevar sin preguntar"
          >
            <Tabla>
              <thead>
                <tr>
                  <Th>Producto</Th>
                  <Th>Día</Th>
                  <Th alineado="der">Cantidad</Th>
                  <Th alineado="der">Precio</Th>
                  <Th alineado="der">Importe</Th>
                  <Th></Th>
                </tr>
              </thead>
              <tbody>
                {state.pedidos_recurrentes
                  .filter((p) => p.cliente_id === cliente.id)
                  .map((p) => {
                    const pr = precioEfectivo(state, cliente.id, p.producto_id);
                    return (
                      <tr key={p.id}>
                        <Td>{nombreProducto(state, p.producto_id)}</Td>
                        <Td>
                          <Etiqueta tono={p.dia === "martes" ? "azul" : "verde"}>{diaTexto(p.dia)}</Etiqueta>
                        </Td>
                        <Td alineado="der">{numero(p.cantidad)}</Td>
                        <Td alineado="der">{pesos(pr)}</Td>
                        <Td alineado="der" fuerte>
                          {pesos(pr * p.cantidad)}
                        </Td>
                        <Td alineado="der">
                          <button
                            onClick={() => acciones.quitarPedidoRecurrente(p.id)}
                            className="text-xs text-rojo underline"
                          >
                            quitar
                          </button>
                        </Td>
                      </tr>
                    );
                  })}
              </tbody>
            </Tabla>

            <div className="mt-4 grid gap-3 sm:grid-cols-4">
              <Campo etiqueta="Producto">
                <Seleccion
                  value={pedido.producto_id}
                  onChange={(e) => setPedido({ ...pedido, producto_id: e.target.value })}
                >
                  <option value="">Selecciona...</option>
                  {state.productos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre}
                    </option>
                  ))}
                </Seleccion>
              </Campo>
              <Campo etiqueta="Día">
                <Seleccion
                  value={pedido.dia}
                  onChange={(e) => setPedido({ ...pedido, dia: e.target.value as DiaRuta })}
                >
                  <option value="martes">Martes</option>
                  <option value="sabado">Sábado</option>
                </Seleccion>
              </Campo>
              <Campo etiqueta="Cantidad">
                <Entrada
                  type="number"
                  min="0"
                  step="0.5"
                  value={pedido.cantidad}
                  onChange={(e) => setPedido({ ...pedido, cantidad: e.target.value })}
                />
              </Campo>
              <div className="flex items-end">
                <Boton
                  deshabilitado={!pedido.producto_id || Number(pedido.cantidad) <= 0}
                  onClick={async () => {
                    await acciones.guardarPedidoRecurrente({
                      cliente_id: cliente.id,
                      producto_id: pedido.producto_id,
                      cantidad: Number(pedido.cantidad),
                      dia: pedido.dia,
                    });
                    setPedido({ ...pedido, producto_id: "", cantidad: "" });
                  }}
                >
                  Guardar pedido
                </Boton>
              </div>
            </div>
          </Tarjeta>

          <Tarjeta
            titulo="Precios de este cliente"
            subtitulo="Si no tiene precio especial, se cobra el de lista"
            acciones={
              cliente.telefono ? (
                <a
                  className="text-[13.5px] font-medium text-tinta underline underline-offset-2"
                  href={`https://wa.me/52${cliente.telefono.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  WhatsApp
                </a>
              ) : null
            }
          >
            <Tabla>
              <thead>
                <tr>
                  <Th>Producto</Th>
                  <Th alineado="der">Lista</Th>
                  <Th alineado="der">Este cliente</Th>
                  <Th alineado="der">Diferencia</Th>
                </tr>
              </thead>
              <tbody>
                {state.productos.map((p) => {
                  const esp = state.precios_cliente.find(
                    (x) => x.cliente_id === cliente.id && x.producto_id === p.id,
                  );
                  return (
                    <tr key={p.id}>
                      <Td>{p.nombre}</Td>
                      <Td alineado="der">{pesos(p.precio_lista)}</Td>
                      <Td alineado="der" fuerte>
                        {esp ? pesos(esp.precio) : <span className="text-suave">—</span>}
                      </Td>
                      <Td alineado="der">
                        {esp ? (
                          <Etiqueta tono={esp.precio < p.precio_lista ? "ambar" : "verde"}>
                            {pesos(esp.precio - p.precio_lista)}
                          </Etiqueta>
                        ) : (
                          ""
                        )}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Tabla>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <Campo etiqueta="Producto">
                <Seleccion
                  value={precio.producto_id}
                  onChange={(e) => setPrecio({ ...precio, producto_id: e.target.value })}
                >
                  <option value="">Selecciona...</option>
                  {state.productos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre}
                    </option>
                  ))}
                </Seleccion>
              </Campo>
              <Campo etiqueta="Precio convenido">
                <Entrada
                  type="number"
                  min="0"
                  step="1"
                  value={precio.valor}
                  onChange={(e) => setPrecio({ ...precio, valor: e.target.value })}
                />
              </Campo>
              <div className="flex items-end">
                <Boton
                  deshabilitado={!precio.producto_id || Number(precio.valor) <= 0}
                  onClick={async () => {
                    await acciones.fijarPrecioCliente(
                      cliente.id,
                      precio.producto_id,
                      Number(precio.valor),
                    );
                    setPrecio({ producto_id: "", valor: "" });
                  }}
                >
                  Fijar precio
                </Boton>
              </div>
            </div>
          </Tarjeta>
        </div>
      )}

      <Tarjeta titulo="Clientes por venta" subtitulo="Últimas 4 semanas">
        <Tabla>
          <thead>
            <tr>
              <Th>Cliente</Th>
              <Th alineado="der">Tickets</Th>
              <Th alineado="der">Venta</Th>
            </tr>
          </thead>
          <tbody>
            {ranking.map((r) => (
              <tr key={r.cliente_id ?? "changui"}>
                <Td fuerte>{r.nombre}</Td>
                <Td alineado="der">{r.tickets}</Td>
                <Td alineado="der" fuerte>
                  {pesos(r.importe)}
                </Td>
              </tr>
            ))}
          </tbody>
        </Tabla>
      </Tarjeta>
    </Pagina>
  );
}
