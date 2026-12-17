"use client";

import { useMemo, useState } from "react";
import {
  Aviso,
  Barra,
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
import { addDays, fechaConDia, finSemana, hoyISO, inicioSemana, rangoSemanaTexto } from "@/lib/dates";
import { pct, pesos, pesosCortos } from "@/lib/format";
import { useDatos } from "@/lib/store";
import type { CategoriaGasto } from "@/lib/types";

const CATEGORIAS: { id: CategoriaGasto; nombre: string }[] = [
  { id: "insumos", nombre: "Insumos de producción" },
  { id: "empaque", nombre: "Empaque y etiqueta" },
  { id: "combustible", nombre: "Combustible de ruta" },
  { id: "mantenimiento", nombre: "Mantenimiento" },
  { id: "nomina", nombre: "Nómina" },
  { id: "servicios", nombre: "Servicios (gas, luz, agua)" },
  { id: "leche", nombre: "Compra de leche" },
  { id: "otros", nombre: "Otros" },
];

export default function Gastos() {
  const { state, listo, acciones } = useDatos();
  const [semana, setSemana] = useState(0);
  const [form, setForm] = useState({
    fecha: hoyISO(),
    categoria: "insumos" as CategoriaGasto,
    concepto: "",
    monto: "",
    proveedor: "",
  });
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const ref = addDays(hoyISO(), semana * 7);
  const desde = inicioSemana(ref);
  const hasta = finSemana(ref);

  const delPeriodo = useMemo(
    () =>
      state.gastos
        .filter((g) => g.fecha >= desde && g.fecha <= hasta)
        .sort((a, b) => b.fecha.localeCompare(a.fecha)),
    [state.gastos, desde, hasta],
  );

  const porCategoria = useMemo(() => {
    const m = new Map<CategoriaGasto, number>();
    for (const g of delPeriodo) m.set(g.categoria, (m.get(g.categoria) ?? 0) + g.monto);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [delPeriodo]);

  const costoLeche = useMemo(
    () =>
      state.entregas
        .filter((e) => e.fecha >= desde && e.fecha <= hasta)
        .reduce((s, e) => s + e.litros * e.precio_litro, 0),
    [state.entregas, desde, hasta],
  );

  if (!listo) {
    return (
      <Pagina titulo="Gastos">
        <Vacio>Cargando información...</Vacio>
      </Pagina>
    );
  }

  const total = delPeriodo.reduce((s, g) => s + g.monto, 0);
  const maxCat = Math.max(1, ...porCategoria.map(([, v]) => v));

  async function guardar() {
    if (!form.concepto || Number(form.monto) <= 0) return;
    setGuardando(true);
    try {
      await acciones.registrarGasto({
        fecha: form.fecha,
        categoria: form.categoria,
        concepto: form.concepto,
        monto: Number(form.monto),
        proveedor: form.proveedor || undefined,
      });
      setMensaje(`Gasto registrado: ${form.concepto}`);
      setForm({ ...form, concepto: "", monto: "", proveedor: "" });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Pagina
      titulo="Gastos de operación"
      descripcion="Lo que hoy se apunta en papel y de memoria: aquí queda en qué se gastó, cuánto y cuándo."
      acciones={
        <>
          <Boton variante="secundario" onClick={() => setSemana((s) => s - 1)}>
            Semana anterior
          </Boton>
          <Boton variante="secundario" onClick={() => setSemana((s) => s + 1)} deshabilitado={semana >= 0}>
            Siguiente
          </Boton>
        </>
      }
    >
      <Lecturas>
        <Indicador etiqueta="Semana" valor={rangoSemanaTexto(ref)} />
        <Indicador etiqueta="Gastos de operación" valor={pesosCortos(total)}
          tono="ambar"
        />
        <Indicador etiqueta="Compra de leche" valor={pesosCortos(costoLeche)}
          tono="azul"
        />
        <Indicador
          etiqueta="Egreso total"
          valor={pesosCortos(total + costoLeche)}
          detalle="Operación + materia prima"
          tono="ambar"
        />
      </Lecturas>

      <Tarjeta titulo="Registrar gasto">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Campo etiqueta="Fecha">
            <Entrada type="date" value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} />
          </Campo>
          <Campo etiqueta="Categoría">
            <Seleccion
              value={form.categoria}
              onChange={(e) => setForm({ ...form, categoria: e.target.value as CategoriaGasto })}
            >
              {CATEGORIAS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </Seleccion>
          </Campo>
          <Campo etiqueta="Concepto">
            <Entrada
              placeholder="Ej. 2 kg de sal"
              value={form.concepto}
              onChange={(e) => setForm({ ...form, concepto: e.target.value })}
            />
          </Campo>
          <Campo etiqueta="Monto">
            <Entrada
              type="number"
              min="0"
              step="10"
              inputMode="decimal"
              value={form.monto}
              onChange={(e) => setForm({ ...form, monto: e.target.value })}
            />
          </Campo>
          <Campo etiqueta="Proveedor">
            <Entrada
              placeholder="Opcional"
              value={form.proveedor}
              onChange={(e) => setForm({ ...form, proveedor: e.target.value })}
            />
          </Campo>
        </div>
        <div className="mt-4">
          <Boton onClick={guardar} deshabilitado={!form.concepto || Number(form.monto) <= 0 || guardando}>
            {guardando ? "Guardando..." : "Registrar gasto"}
          </Boton>
        </div>
        {mensaje && (
          <div className="mt-3">
            <Aviso tono="verde">{mensaje}</Aviso>
          </div>
        )}
      </Tarjeta>

      <Tarjeta titulo="En qué se gastó" subtitulo="Distribución por categoría de la semana">
        {porCategoria.length === 0 ? (
          <Vacio>Sin gastos registrados en esta semana.</Vacio>
        ) : (
          <Tabla>
            <thead>
              <tr>
                <Th>Categoría</Th>
                <Th alineado="der">Monto</Th>
                <Th alineado="der">Peso</Th>
                <Th></Th>
              </tr>
            </thead>
            <tbody>
              {porCategoria.map(([cat, monto]) => (
                <tr key={cat}>
                  <Td fuerte>{CATEGORIAS.find((c) => c.id === cat)?.nombre ?? cat}</Td>
                  <Td alineado="der" fuerte>
                    {pesos(monto)}
                  </Td>
                  <Td alineado="der">{pct(total > 0 ? (monto / total) * 100 : 0)}</Td>
                  <Td className="w-40">
                    <Barra valor={monto} max={maxCat} tono="ambar" />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Tabla>
        )}
      </Tarjeta>

      <Tarjeta titulo="Movimientos de la semana">
        {delPeriodo.length === 0 ? (
          <Vacio>Sin gastos en el periodo.</Vacio>
        ) : (
          <Tabla>
            <thead>
              <tr>
                <Th>Fecha</Th>
                <Th>Categoría</Th>
                <Th>Concepto</Th>
                <Th>Proveedor</Th>
                <Th alineado="der">Monto</Th>
              </tr>
            </thead>
            <tbody>
              {delPeriodo.map((g) => (
                <tr key={g.id}>
                  <Td>{fechaConDia(g.fecha)}</Td>
                  <Td>
                    <Etiqueta tono="neutro">
                      {CATEGORIAS.find((c) => c.id === g.categoria)?.nombre ?? g.categoria}
                    </Etiqueta>
                  </Td>
                  <Td fuerte>{g.concepto}</Td>
                  <Td className="text-xs text-suave">{g.proveedor ?? "—"}</Td>
                  <Td alineado="der" fuerte>
                    {pesos(g.monto)}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Tabla>
        )}
      </Tarjeta>
    </Pagina>
  );
}
