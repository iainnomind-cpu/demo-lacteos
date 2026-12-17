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
import { addDays, fechaCorta, finSemana, hoyISO, inicioSemana, nombreDia } from "@/lib/dates";
import { litros, numero, pesos, pesosCortos } from "@/lib/format";
import { useDatos } from "@/lib/store";

export default function Acopio() {
  const { state, listo, acciones } = useDatos();
  const [semana, setSemana] = useState(0);
  const [form, setForm] = useState({
    proveedor_id: "",
    fecha: hoyISO(),
    litros: "",
    tambos: "1",
    nota: "",
  });
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const ref = addDays(hoyISO(), semana * 7);
  const desde = inicioSemana(ref);
  const hasta = finSemana(ref);
  const dias = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(desde, i)), [desde]);

  const matriz = useMemo(() => {
    return state.proveedores.map((prov) => {
      const porDia = dias.map((d) =>
        state.entregas
          .filter((e) => e.proveedor_id === prov.id && e.fecha === d)
          .reduce((s, e) => s + e.litros, 0),
      );
      const total = porDia.reduce((s, x) => s + x, 0);
      return { prov, porDia, total, importe: total * prov.precio_litro };
    });
  }, [state.proveedores, state.entregas, dias]);

  const totalLitros = matriz.reduce((s, f) => s + f.total, 0);
  const totalImporte = matriz.reduce((s, f) => s + f.importe, 0);
  const costoPromedio = totalLitros > 0 ? totalImporte / totalLitros : 0;

  const puedeGuardar = form.proveedor_id !== "" && Number(form.litros) > 0;

  async function guardar() {
    if (!puedeGuardar) return;
    setGuardando(true);
    try {
      await acciones.registrarEntrega({
        proveedor_id: form.proveedor_id,
        fecha: form.fecha,
        litros: Number(form.litros),
        tambos: Number(form.tambos) || 1,
        nota: form.nota || undefined,
      });
      setMensaje(`Entrega registrada: ${form.litros} L`);
      setForm({ ...form, litros: "", nota: "" });
    } finally {
      setGuardando(false);
    }
  }

  if (!listo) {
    return (
      <Pagina titulo="Acopio de leche">
        <Vacio>Cargando información...</Vacio>
      </Pagina>
    );
  }

  return (
    <Pagina
      titulo="Acopio de leche"
      descripcion="Entrega diaria de cada lechero. El acumulado de la semana es lo que se les paga."
      acciones={
        <>
          <Boton variante="secundario" onClick={() => setSemana((s) => s - 1)}>
            Semana anterior
          </Boton>
          <Boton variante="secundario" onClick={() => setSemana(0)} deshabilitado={semana === 0}>
            Semana actual
          </Boton>
          <Boton
            variante="secundario"
            onClick={() => setSemana((s) => s + 1)}
            deshabilitado={semana >= 0}
          >
            Siguiente
          </Boton>
        </>
      }
    >
      <Lecturas>
        <Indicador etiqueta="Litros de la semana" valor={litros(totalLitros)}
          tono="azul"
        />
        <Indicador etiqueta="A pagar a lecheros" valor={pesosCortos(totalImporte)}
          tono="ambar"
        />
        <Indicador
          etiqueta="Costo promedio"
          valor={`${pesos(costoPromedio)} / L`}
          detalle={`${state.proveedores.filter((p) => p.activo).length} lecheros activos`}
        />
      </Lecturas>

      <Tarjeta titulo="Registrar entrega" subtitulo="Captura rápida de la recepción del día">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Campo etiqueta="Lechero">
            <Seleccion
              value={form.proveedor_id}
              onChange={(e) => setForm({ ...form, proveedor_id: e.target.value })}
            >
              <option value="">Selecciona...</option>
              {state.proveedores
                .filter((p) => p.activo)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} — {pesos(p.precio_litro)}/L
                  </option>
                ))}
            </Seleccion>
          </Campo>
          <Campo etiqueta="Fecha">
            <Entrada
              type="date"
              value={form.fecha}
              onChange={(e) => setForm({ ...form, fecha: e.target.value })}
            />
          </Campo>
          <Campo etiqueta="Litros">
            <Entrada
              type="number"
              min="0"
              step="0.5"
              inputMode="decimal"
              placeholder="0"
              value={form.litros}
              onChange={(e) => setForm({ ...form, litros: e.target.value })}
            />
          </Campo>
          <Campo etiqueta="Tambos">
            <Entrada
              type="number"
              min="1"
              step="1"
              value={form.tambos}
              onChange={(e) => setForm({ ...form, tambos: e.target.value })}
            />
          </Campo>
          <Campo etiqueta="Nota">
            <Entrada
              placeholder="Opcional"
              value={form.nota}
              onChange={(e) => setForm({ ...form, nota: e.target.value })}
            />
          </Campo>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <Boton onClick={guardar} deshabilitado={!puedeGuardar || guardando}>
            {guardando ? "Guardando..." : "Registrar entrega"}
          </Boton>
          {form.proveedor_id && Number(form.litros) > 0 && (
            <p className="text-sm text-suave">
              Importe:{" "}
              <strong className="num text-tinta">
                {pesos(
                  Number(form.litros) *
                    (state.proveedores.find((p) => p.id === form.proveedor_id)?.precio_litro ?? 0),
                )}
              </strong>
            </p>
          )}
        </div>
        {mensaje && (
          <div className="mt-3">
            <Aviso tono="verde">{mensaje}</Aviso>
          </div>
        )}
      </Tarjeta>

      <Tarjeta
        titulo={`Semana del ${fechaCorta(desde)} al ${fechaCorta(hasta)}`}
        subtitulo="Litros entregados por lechero y por día"
      >
        {totalLitros === 0 ? (
          <Vacio>No hay entregas registradas en esta semana.</Vacio>
        ) : (
          <Tabla>
            <thead>
              <tr>
                <Th>Lechero</Th>
                {dias.map((d) => (
                  <Th key={d} alineado="der">
                    {nombreDia(d).slice(0, 3)} {fechaCorta(d).split(" ")[0]}
                  </Th>
                ))}
                <Th alineado="der">Total L</Th>
                <Th alineado="der">$/L</Th>
                <Th alineado="der">Importe</Th>
              </tr>
            </thead>
            <tbody>
              {matriz.map((f) => (
                <tr key={f.prov.id}>
                  <Td fuerte>
                    {f.prov.nombre}
                    <span className="block text-xs font-normal text-suave">{f.prov.rancho}</span>
                  </Td>
                  {f.porDia.map((v, i) => (
                    <Td key={i} alineado="der">
                      {v > 0 ? numero(v) : <span className="text-regla">—</span>}
                    </Td>
                  ))}
                  <Td alineado="der" fuerte>
                    {numero(f.total)}
                  </Td>
                  <Td alineado="der">{pesos(f.prov.precio_litro)}</Td>
                  <Td alineado="der" fuerte>
                    {pesos(f.importe)}
                  </Td>
                </tr>
              ))}
              <tr className="bg-tinte">
                <Td fuerte>Total</Td>
                {dias.map((d, i) => (
                  <Td key={d} alineado="der" fuerte>
                    {numero(matriz.reduce((s, f) => s + f.porDia[i], 0))}
                  </Td>
                ))}
                <Td alineado="der" fuerte>
                  {numero(totalLitros)}
                </Td>
                <Td></Td>
                <Td alineado="der" fuerte>
                  {pesos(totalImporte)}
                </Td>
              </tr>
            </tbody>
          </Tabla>
        )}
      </Tarjeta>

      <Tarjeta titulo="Padron de lecheros">
        <Tabla>
          <thead>
            <tr>
              <Th>Nombre</Th>
              <Th>Rancho</Th>
              <Th>Teléfono</Th>
              <Th alineado="der">Precio por litro</Th>
              <Th alineado="centro">Estado</Th>
            </tr>
          </thead>
          <tbody>
            {state.proveedores.map((p) => (
              <tr key={p.id}>
                <Td fuerte>{p.nombre}</Td>
                <Td>{p.rancho}</Td>
                <Td>{p.telefono}</Td>
                <Td alineado="der">{pesos(p.precio_litro)}</Td>
                <Td alineado="centro">
                  <Etiqueta tono={p.activo ? "verde" : "neutro"}>
                    {p.activo ? "Activo" : "Inactivo"}
                  </Etiqueta>
                </Td>
              </tr>
            ))}
          </tbody>
        </Tabla>
      </Tarjeta>
    </Pagina>
  );
}
