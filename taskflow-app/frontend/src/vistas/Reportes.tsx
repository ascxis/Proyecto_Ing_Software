import { useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { nombreDe, type Ctx } from '../contexto';
import { descargarTexto, tareasACsv } from '../csv';
import { diasHasta } from '../fechas';
import { IconoAlerta, IconoCheck, IconoDescargar, IconoReportes } from '../icons';
import { ESTADOS, type Estado, type Tarea } from '../types';
import { botonSecundario, campoChico, Esqueleto, tarjeta, Vacio } from '../ui';

/* Gráficas en HTML/CSS (sin librerías): barras ≤ 24 px, extremo de datos redondeado, 2 px de separación entre segmentos,
   leyenda siempre que hay ≥ 2 series, tooltip al pasar el mouse y tabla de datos para lectores de pantalla y teclado. */
const SERIE = '#6366f1';      // serie única (índigo validado)
const CRITICO = '#dc2626';    // estado crítico (vencidas): siempre con texto
const DIA = 864e5;

type Tip = { x: number; y: number; texto: string } | null;
function useTooltip() {
  const ref = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip>(null);
  const mostrar = (texto: string) => (e: MouseEvent) => {
    const r = ref.current?.getBoundingClientRect(); if (!r) return;
    setTip({ x: e.clientX - r.left, y: e.clientY - r.top, texto });
  };
  const capa = tip && <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full -mt-2 whitespace-nowrap rounded-lg bg-gray-900 px-2.5 py-1.5 text-xs text-white shadow" style={{ left: tip.x, top: tip.y - 8 }}>{tip.texto}</div>;
  return { ref, mostrar, ocultar: () => setTip(null), capa };
}

function Grafica({ titulo, subtitulo, leyenda, tabla, children }: { titulo: string; subtitulo: string; leyenda?: ReactNode; tabla: { cab: string[]; filas: (string | number)[][] }; children: ReactNode }) {
  return (
    <figure className={`${tarjeta} p-5 flex flex-col`}>
      <figcaption className="mb-4"><h3 className="font-bold">{titulo}</h3><p className="text-xs text-gray-600">{subtitulo}</p></figcaption>
      {leyenda}
      <div className="flex-1">{children}</div>
      <details className="mt-3 text-xs text-gray-700"><summary className="cursor-pointer text-indigo-700 hover:underline">Ver datos en tabla</summary>
        <table className="mt-2 w-full text-left"><thead><tr>{tabla.cab.map((h) => <th key={h} className="py-1 pr-2 font-semibold">{h}</th>)}</tr></thead>
          <tbody>{tabla.filas.map((f, i) => <tr key={i} className="border-t border-gray-100">{f.map((v, j) => <td key={j} className="py-1 pr-2">{v}</td>)}</tr>)}</tbody></table></details>
    </figure>
  );
}

function Leyenda({ items }: { items: { nombre: string; color: string }[] }) {
  return <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-700 mb-3" aria-label="Leyenda">{items.map((i) => <li key={i.nombre} className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm" style={{ background: i.color }} aria-hidden="true" />{i.nombre}</li>)}</ul>;
}

/** Columnas de una serie, con el valor sobre cada columna (pocas columnas: legible). */
function Columnas({ datos }: { datos: { etiqueta: string; valor: number; color?: string; detalle: string }[] }) {
  const t = useTooltip(); const max = Math.max(1, ...datos.map((d) => d.valor));
  return (
    <div ref={t.ref} className="relative" onMouseLeave={t.ocultar}>
      <div className="flex items-end gap-1 h-44 border-b border-gray-200" aria-hidden="true">
        {datos.map((d) => (
          <div key={d.etiqueta} className="flex-1 h-full flex flex-col justify-end items-center" onMouseMove={t.mostrar(d.detalle)}>
            <span className="text-xs text-gray-700 mb-1 tabular-nums">{d.valor}</span>
            <div className="w-full max-w-6 rounded-t" style={{ height: `${(d.valor / max) * 100}%`, minHeight: d.valor ? 3 : 0, background: d.color ?? SERIE }} />
          </div>))}
      </div>
      <div className="flex gap-1 mt-1.5" aria-hidden="true">{datos.map((d) => <span key={d.etiqueta} className="flex-1 text-center text-[10px] sm:text-[11px] text-gray-600 leading-tight">{d.etiqueta}</span>)}</div>
      {t.capa}
    </div>
  );
}

/** Barras horizontales apiladas por estado; el largo es proporcional al total de la fila. */
function BarrasApiladas({ filas, estados }: { filas: { nombre: string; valores: Partial<Record<Estado, number>> }[]; estados: Estado[] }) {
  const t = useTooltip();
  const total = (f: (typeof filas)[number]) => estados.reduce((s, e) => s + (f.valores[e] ?? 0), 0);
  const max = Math.max(1, ...filas.map(total));
  return (
    <div ref={t.ref} className="relative space-y-2.5" onMouseLeave={t.ocultar} aria-hidden="true">
      {filas.map((f) => {
        const n = total(f);
        return (
          <div key={f.nombre} className="grid grid-cols-[minmax(5rem,9rem)_1fr_2rem] items-center gap-2 text-xs">
            <span className="truncate text-gray-700" title={f.nombre}>{f.nombre}</span>
            <div className="flex gap-[2px] h-5" style={{ width: `${(n / max) * 100}%` }}>
              {estados.filter((e) => f.valores[e]).map((e, i, arr) => {
                const est = ESTADOS.find((x) => x.valor === e)!;
                return <div key={e} onMouseMove={t.mostrar(`${f.nombre} · ${est.etiqueta}: ${f.valores[e]}`)} className={`h-full ${i === arr.length - 1 ? 'rounded-r' : ''}`} style={{ flexGrow: f.valores[e], background: est.hex }} />;
              })}
            </div>
            <span className="text-gray-700 tabular-nums text-right">{n}</span>
          </div>);
      })}
      {t.capa}
    </div>
  );
}

function inicioSemana(ms: number) { const d = new Date(ms); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); }
/** Suma semanas por calendario (respeta cambios de horario, a diferencia de sumar 7 × 24 h). */
function masSemanas(ms: number, n: number) { const d = new Date(ms); d.setDate(d.getDate() + 7 * n); return d.getTime(); }
const corto = (ms: number) => new Date(ms).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }).replace('.', '');

export function Reportes({ c }: { c: Ctx }) {
  const [proyecto, setProyecto] = useState('');
  if (!c.cargado) return <div className="grid lg:grid-cols-2 gap-4">{[0, 1, 2, 3].map((i) => <Esqueleto key={i} className="h-72" />)}</div>;
  const tareas: Tarea[] = c.tareas.filter((t) => !proyecto || t.proyectoId === proyecto);
  const proyectos = c.proyectos.filter((p) => !proyecto || p.id === proyecto);
  const abiertas = tareas.filter((t) => t.estado !== 'COMPLETADA');
  const completadas = tareas.filter((t) => t.estado === 'COMPLETADA');
  const vencidas = abiertas.filter((t) => t.fechaLimite && diasHasta(t.fechaLimite) < 0);
  const ahora = Date.now();
  const ultimos7 = completadas.filter((t) => t.completadaEn && ahora - t.completadaEn <= 7 * DIA).length;
  const pasosHechos = tareas.reduce((s, t) => s + (t.checklistHechos ?? 0), 0), pasosTotal = tareas.reduce((s, t) => s + (t.checklistTotal ?? 0), 0);

  // Completadas por semana: 8 semanas, de lunes a domingo, la última es la actual.
  const semana0 = inicioSemana(ahora);
  const semanas = Array.from({ length: 8 }, (_, i) => masSemanas(semana0, i - 7));
  const porSemana = semanas.map((s) => {
    const n = completadas.filter((t) => t.completadaEn && t.completadaEn >= s && t.completadaEn < masSemanas(s, 1)).length;
    return { etiqueta: corto(s), valor: n, detalle: `Semana del ${corto(s)}: ${n} completada${n === 1 ? '' : 's'}` };
  });

  // Carga abierta por persona (pendientes y en progreso), de mayor a menor.
  const personas = new Map<string, { nombre: string; valores: Partial<Record<Estado, number>> }>();
  abiertas.forEach((t) => {
    const k = t.asignadoId ?? '';
    const fila = personas.get(k) ?? { nombre: t.asignadoId ? nombreDe(c, t.asignadoId) : 'Sin asignar', valores: {} };
    fila.valores[t.estado] = (fila.valores[t.estado] ?? 0) + 1; personas.set(k, fila);
  });
  const carga = [...personas.values()].sort((a, b) => Object.values(b.valores).reduce((x, y) => x + (y ?? 0), 0) - Object.values(a.valores).reduce((x, y) => x + (y ?? 0), 0));

  // Estado por proyecto.
  const porProyecto = proyectos.map((p) => {
    const de = tareas.filter((t) => t.proyectoId === p.id);
    return { nombre: p.nombre, valores: Object.fromEntries(ESTADOS.map((e) => [e.valor, de.filter((t) => t.estado === e.valor).length])) as Record<Estado, number> };
  }).filter((f) => Object.values(f.valores).some((v) => v > 0));

  // Vencimientos de las tareas abiertas.
  const cubos: { etiqueta: string; prueba: (d: number | null) => boolean; color?: string }[] = [
    { etiqueta: 'Vencidas', prueba: (d) => d !== null && d < 0, color: CRITICO },
    { etiqueta: 'Esta semana', prueba: (d) => d !== null && d >= 0 && d < 7 },
    { etiqueta: 'Próxima semana', prueba: (d) => d !== null && d >= 7 && d < 14 },
    { etiqueta: 'En 2–4 semanas', prueba: (d) => d !== null && d >= 14 && d < 28 },
    { etiqueta: 'Más adelante', prueba: (d) => d !== null && d >= 28 },
    { etiqueta: 'Sin fecha', prueba: (d) => d === null },
  ];
  const vencimientos = cubos.map((b) => {
    const n = abiertas.filter((t) => b.prueba(t.fechaLimite ? diasHasta(t.fechaLimite) : null)).length;
    return { etiqueta: b.etiqueta, valor: n, color: b.color, detalle: `${b.etiqueta}: ${n} tarea${n === 1 ? '' : 's'} abierta${n === 1 ? '' : 's'}` };
  });

  function exportar() {
    const nombre = proyecto ? (c.proyectos.find((p) => p.id === proyecto)?.nombre ?? 'proyecto') : 'todas';
    descargarTexto(`tareas-${nombre.toLowerCase().replace(/[^a-z0-9áéíóúñ]+/gi, '-')}-${new Date().toISOString().slice(0, 10)}.csv`, tareasACsv(c, tareas));
    c.aviso(`Exportadas ${tareas.length} tareas a CSV`);
  }

  const kpis = [
    { titulo: 'Tareas', valor: String(tareas.length), nota: `${abiertas.length} abiertas` },
    { titulo: 'Completadas', valor: `${tareas.length ? Math.round((completadas.length / tareas.length) * 100) : 0}%`, nota: `${completadas.length} de ${tareas.length}` },
    { titulo: 'Completadas en 7 días', valor: String(ultimos7), nota: 'según la fecha de cierre' },
    { titulo: 'Vencidas', valor: String(vencidas.length), nota: vencidas.length ? 'requieren atención' : 'al día', alerta: vencidas.length > 0 },
    { titulo: 'Pasos de checklist', valor: `${pasosHechos}/${pasosTotal}`, nota: pasosTotal ? `${Math.round((pasosHechos / pasosTotal) * 100)}% hechos` : 'sin pasos' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <div className="flex items-center gap-2"><label htmlFor="rep-proyecto" className="text-sm text-gray-700">Proyecto</label>
          <select id="rep-proyecto" className={campoChico} value={proyecto} onChange={(e) => setProyecto(e.target.value)}><option value="">Todos los proyectos</option>{c.proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></div>
        <button onClick={exportar} className={botonSecundario} disabled={tareas.length === 0}><IconoDescargar size={16} />Exportar CSV</button>
      </div>
      {tareas.length === 0 ? <div className={tarjeta}><Vacio icono={<IconoReportes />} titulo="Todavía no hay datos" texto="Crea tareas en tus proyectos para ver los reportes." /></div> : <>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">{kpis.map((k) => (
          <div key={k.titulo} className={`${tarjeta} p-4`}><p className="text-xs text-gray-600">{k.titulo}</p><p className="text-2xl font-bold mt-1 tabular-nums">{k.valor}</p>
            <p className={`text-xs mt-1 inline-flex items-center gap-1 ${k.alerta ? 'text-red-700' : 'text-gray-600'}`}>{k.alerta ? <IconoAlerta size={13} /> : <IconoCheck size={13} />}{k.nota}</p></div>))}</div>
        <div className="grid lg:grid-cols-2 gap-4">
          <Grafica titulo="Completadas por semana" subtitulo="Tareas cerradas en las últimas 8 semanas (lunes a domingo)" tabla={{ cab: ['Semana', 'Completadas'], filas: porSemana.map((s) => [s.etiqueta, s.valor]) }}>
            <Columnas datos={porSemana} />
          </Grafica>
          <Grafica titulo="Vencimientos" subtitulo="Tareas abiertas según su fecha límite" tabla={{ cab: ['Periodo', 'Tareas'], filas: vencimientos.map((v) => [v.etiqueta, v.valor]) }}>
            <Columnas datos={vencimientos} />
          </Grafica>
          <Grafica titulo="Carga de trabajo por persona" subtitulo="Tareas abiertas asignadas" leyenda={<Leyenda items={ESTADOS.filter((e) => e.valor !== 'COMPLETADA').map((e) => ({ nombre: e.etiqueta, color: e.hex }))} />}
            tabla={{ cab: ['Persona', 'Pendiente', 'En progreso'], filas: carga.map((f) => [f.nombre, f.valores.PENDIENTE ?? 0, f.valores.EN_PROCESO ?? 0]) }}>
            {carga.length ? <BarrasApiladas filas={carga} estados={['PENDIENTE', 'EN_PROCESO']} /> : <p className="text-sm text-gray-600">No hay tareas abiertas.</p>}
          </Grafica>
          <Grafica titulo="Estado por proyecto" subtitulo="Tareas de cada proyecto por estado" leyenda={<Leyenda items={ESTADOS.map((e) => ({ nombre: e.etiqueta, color: e.hex }))} />}
            tabla={{ cab: ['Proyecto', ...ESTADOS.map((e) => e.etiqueta)], filas: porProyecto.map((f) => [f.nombre, ...ESTADOS.map((e) => f.valores[e.valor])]) }}>
            <BarrasApiladas filas={porProyecto} estados={ESTADOS.map((e) => e.valor)} />
          </Grafica>
        </div>
      </>}
    </div>
  );
}
