import { useState } from 'react';
import type { Ctx } from '../contexto';
import { vencimiento } from '../fechas';
import { IconoCalendario, IconoSiguiente, IconoVolver } from '../icons';
import { ESTADOS, type Tarea } from '../types';
import { botonSecundario, campoChico, Esqueleto, Modal, tarjeta } from '../ui';

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MAX_POR_DIA = 3;
const mayus = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const diaLargo = (d: Date) => mayus(d.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }));
const clave = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Calendario mensual por fecha límite. En pantallas pequeñas se muestra como agenda (lista por día). */
export function Calendario({ c }: { c: Ctx }) {
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const [mes, setMes] = useState(() => new Date(hoy.getFullYear(), hoy.getMonth(), 1));
  const [proyecto, setProyecto] = useState('');
  const [soloMias, setSoloMias] = useState(false);
  const [dia, setDia] = useState<string | null>(null);
  if (!c.cargado) return <Esqueleto className="h-96" />;

  const tareas = c.tareas.filter((t) => t.fechaLimite && (!proyecto || t.proyectoId === proyecto) && (!soloMias || t.asignadoId === c.yo.id));
  const porDia = new Map<string, Tarea[]>();
  tareas.forEach((t) => { const l = porDia.get(t.fechaLimite) ?? []; l.push(t); porDia.set(t.fechaLimite, l); });
  const orden = (a: Tarea, b: Tarea) => Number(a.estado === 'COMPLETADA') - Number(b.estado === 'COMPLETADA') || a.titulo.localeCompare(b.titulo);
  porDia.forEach((l) => l.sort(orden));

  const primero = new Date(mes); const desfase = (primero.getDay() + 6) % 7;
  const inicio = new Date(primero); inicio.setDate(1 - desfase);
  const celdas = Array.from({ length: 42 }, (_, i) => { const d = new Date(inicio); d.setDate(inicio.getDate() + i); return d; });
  const semanas = celdas[35].getMonth() === mes.getMonth() ? 6 : 5;
  const crudo = mes.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
  const titulo = mayus(crudo);
  const delMes = [...porDia.entries()].filter(([k]) => k.startsWith(clave(mes).slice(0, 7))).sort(([a], [b]) => a.localeCompare(b));
  const mover = (n: number) => setMes(new Date(mes.getFullYear(), mes.getMonth() + n, 1));
  const enMes = delMes.reduce((s, [, l]) => s + l.length, 0);

  const Chip = ({ t, antes }: { t: Tarea; antes?: () => void }) => {
    const v = vencimiento(t), est = ESTADOS.find((e) => e.valor === t.estado)!;
    return (
      <button onClick={() => { antes?.(); c.abrirTarea(t.id); }} title={`${t.titulo} · ${est.etiqueta}${v ? ' · ' + v.texto : ''}`} data-testid="cal-tarea"
        className={`w-full text-left flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[11px] hover:bg-indigo-50 ${t.estado === 'COMPLETADA' ? 'text-gray-500 line-through' : v?.tipo === 'vencida' ? 'text-red-800 bg-red-50' : 'text-gray-800 bg-gray-50'}`}>
        <span className={`w-2 h-2 rounded-full shrink-0 ${est.punto}`} aria-hidden="true" /><span className="truncate">{t.titulo}</span>
      </button>);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <div className="flex items-center gap-1">
          <button onClick={() => mover(-1)} className="p-2 rounded-lg hover:bg-gray-100" aria-label="Mes anterior"><IconoVolver /></button>
          <h3 className="text-lg font-bold min-w-[11rem] text-center" aria-live="polite">{titulo}</h3>
          <button onClick={() => mover(1)} className="p-2 rounded-lg hover:bg-gray-100" aria-label="Mes siguiente"><IconoSiguiente /></button>
          <button onClick={() => setMes(new Date(hoy.getFullYear(), hoy.getMonth(), 1))} className={`${botonSecundario} py-1.5 text-sm ml-1`}>Hoy</button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Filtrar por proyecto" className={campoChico} value={proyecto} onChange={(e) => setProyecto(e.target.value)}><option value="">Todos los proyectos</option>{c.proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>
          <label className="inline-flex items-center gap-1.5 text-sm text-gray-700"><input type="checkbox" checked={soloMias} onChange={(e) => setSoloMias(e.target.checked)} />Solo mis tareas</label>
        </div>
      </div>
      <ul className="flex flex-wrap gap-3 text-xs text-gray-700" aria-label="Leyenda">{ESTADOS.map((s) => <li key={s.valor} className="inline-flex items-center gap-1.5"><span className={`w-2.5 h-2.5 rounded-full ${s.punto}`} />{s.etiqueta}</li>)}<li className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-red-100 border border-red-300" />Vencida</li></ul>

      {/* Escritorio y tableta: cuadrícula mensual */}
      <div className={`${tarjeta} hidden md:block overflow-hidden`} role="table" aria-label={`Calendario de ${titulo}`}>
        <div className="grid grid-cols-7 bg-gray-50 border-b border-gray-200" role="row">{DIAS.map((d) => <div key={d} role="columnheader" className="px-2 py-2 text-xs font-semibold text-gray-600">{d}</div>)}</div>
        {Array.from({ length: semanas }, (_, s) => (
          <div key={s} className="grid grid-cols-7 border-b border-gray-100 last:border-0" role="row">
            {celdas.slice(s * 7, s * 7 + 7).map((d) => {
              const k = clave(d), lista = porDia.get(k) ?? [], fuera = d.getMonth() !== mes.getMonth(), esHoy = d.getTime() === hoy.getTime();
              return (
                <div key={k} role="cell" aria-label={`${d.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}: ${lista.length} tareas`}
                  className={`min-h-28 p-1.5 border-r border-gray-100 last:border-0 ${fuera ? 'bg-gray-50/60' : ''}`}>
                  <div className={`text-xs mb-1 w-6 h-6 flex items-center justify-center rounded-full ${esHoy ? 'bg-indigo-600 text-white font-bold' : fuera ? 'text-gray-400' : 'text-gray-700'}`}>{d.getDate()}</div>
                  <div className="space-y-0.5">{lista.slice(0, MAX_POR_DIA).map((t) => <Chip key={t.id} t={t} />)}
                    {lista.length > MAX_POR_DIA && <button onClick={() => setDia(k)} className="text-[11px] text-indigo-700 hover:underline px-1.5">+{lista.length - MAX_POR_DIA} más</button>}</div>
                </div>);
            })}
          </div>))}
      </div>

      {/* Celular: agenda del mes */}
      <div className="md:hidden space-y-3" aria-label={`Agenda de ${titulo}`}>
        {delMes.length === 0 && <div className={`${tarjeta} p-6 text-center text-sm text-gray-600`}><IconoCalendario className="mx-auto mb-2 text-gray-400" size={28} />No hay tareas con fecha límite en este mes.</div>}
        {delMes.map(([k, lista]) => {
          const d = new Date(k + 'T00:00:00');
          return (
            <section key={k} className={`${tarjeta} p-3`} aria-label={d.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}>
              <h4 className={`text-sm font-semibold mb-2 ${d.getTime() === hoy.getTime() ? 'text-indigo-700' : ''}`}>{diaLargo(d)}{d.getTime() === hoy.getTime() && ' · hoy'}</h4>
              <div className="space-y-1">{lista.map((t) => <Chip key={t.id} t={t} />)}</div>
            </section>);
        })}
      </div>
      <p className="text-xs text-gray-600">{enMes} tarea{enMes === 1 ? '' : 's'} con fecha límite en {titulo}.</p>

      {dia && (
        <Modal titulo={diaLargo(new Date(dia + 'T00:00:00'))} onClose={() => setDia(null)}>
          <div className="space-y-1">{(porDia.get(dia) ?? []).map((t) => <Chip key={t.id} t={t} antes={() => setDia(null)} />)}</div>
        </Modal>)}
    </div>
  );
}
