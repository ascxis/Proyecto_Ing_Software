import type { ReactNode } from 'react';
import type { Ctx } from '../contexto';
import { vencimiento } from '../fechas';
import { IconoActividad, IconoAlerta, IconoCarpeta, IconoCheck, IconoGrafico, IconoLista, IconoReloj } from '../icons';
import { navegar } from '../ruta';
import { ESTADOS, PRIORIDADES, type Tarea } from '../types';
import { Esqueleto, tarjeta, textoPrioridad, Vacio } from '../ui';
import { BadgeVencimiento, FechaLimite } from './comunes';
import { ActividadReciente } from './organizacion';

const Stat = ({ titulo, n, icono, color }: { titulo: string; n: number; icono: ReactNode; color: string }) => (
  <div className={`${tarjeta} p-5 flex flex-col gap-2`}>
    <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${color}`}>{icono}</span>
    <div className="text-3xl font-bold">{n}</div>
    <div className="text-xs text-gray-600">{titulo}</div>
  </div>
);

function ListaTrabajo({ c, titulo, lista, vacio }: { c: Ctx; titulo: string; lista: Tarea[]; vacio: string }) {
  return (
    <div>
      <h4 className="text-sm font-semibold text-gray-700 mb-2">{titulo} <span className="text-gray-500 font-normal">({lista.length})</span></h4>
      {lista.length === 0 ? <p className="text-sm text-gray-500">{vacio}</p> : (
        <ul className="space-y-1.5">{lista.slice(0, 6).map((t) => (
          <li key={t.id}><button onClick={() => c.abrirTarea(t.id)} className="w-full text-left flex items-center gap-2 p-2 rounded-lg hover:bg-gray-50 text-sm">
            <span className="flex-1 min-w-0 truncate font-medium">{t.titulo}</span><BadgeVencimiento t={t} /><span className="text-xs text-gray-500 hidden sm:inline"><FechaLimite t={t} /></span>
          </button></li>))}</ul>)}
    </div>
  );
}

export function Dashboard({ c }: { c: Ctx }) {
  if (!c.cargado) return <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{[0, 1, 2, 3].map((i) => <Esqueleto key={i} className="h-32" />)}<Esqueleto className="h-64 col-span-2 lg:col-span-4" /></div>;
  const completadas = c.tareas.filter((t) => t.estado === 'COMPLETADA').length;
  const mias = c.tareas.filter((t) => t.asignadoId === c.yo.id && t.estado !== 'COMPLETADA').sort((a, b) => (a.fechaLimite || '9999').localeCompare(b.fechaLimite || '9999'));
  const vencidas = mias.filter((t) => vencimiento(t)?.tipo === 'vencida');
  const proximas = mias.filter((t) => { const v = vencimiento(t); return v && v.tipo !== 'vencida'; });
  const resto = mias.filter((t) => !vencimiento(t));
  const total = c.tareas.length || 1;
  const abiertas = c.tareas.filter((t) => t.estado !== 'COMPLETADA');
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat titulo="Proyectos totales" n={c.proyectos.length} icono={<IconoCarpeta />} color="bg-indigo-50 text-indigo-600" />
        <Stat titulo="Tareas totales" n={c.tareas.length} icono={<IconoLista />} color="bg-purple-50 text-purple-600" />
        <Stat titulo="Tareas completadas" n={completadas} icono={<IconoCheck />} color="bg-green-50 text-green-700" />
        <Stat titulo="Tareas pendientes" n={c.tareas.length - completadas} icono={<IconoReloj />} color="bg-amber-50 text-amber-700" />
      </div>
      <div className="grid lg:grid-cols-3 gap-6">
        <section className={`${tarjeta} p-6 lg:col-span-2`} aria-labelledby="mi-trabajo">
          <div className="flex items-center justify-between mb-4"><h3 id="mi-trabajo" className="font-bold">Mi trabajo</h3>{vencidas.length > 0 && <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 bg-red-50 px-2 py-1 rounded-full"><IconoAlerta size={14} />{vencidas.length} vencida{vencidas.length > 1 ? 's' : ''}</span>}</div>
          {mias.length === 0 ? <Vacio icono={<IconoCheck />} titulo="No tienes tareas abiertas" texto="Cuando te asignen una tarea aparecerá aquí, ordenada por fecha límite." /> : (
            <div className="grid md:grid-cols-3 gap-4">
              <ListaTrabajo c={c} titulo="Vencidas" lista={vencidas} vacio="Nada vencido." />
              <ListaTrabajo c={c} titulo="Próximos 3 días" lista={proximas} vacio="Nada urgente." />
              <ListaTrabajo c={c} titulo="Más adelante" lista={resto} vacio="Sin más tareas." />
            </div>)}
        </section>
        <section className={`${tarjeta} p-6`} aria-labelledby="resumen">
          <h3 id="resumen" className="font-bold mb-4 flex items-center gap-2"><IconoGrafico />Resumen</h3>
          <p className="text-xs text-gray-600 mb-2">Tareas por estado</p>
          <div className="flex h-3 rounded-full overflow-hidden bg-gray-100" role="img" aria-label={ESTADOS.map((s) => `${s.etiqueta}: ${c.tareas.filter((t) => t.estado === s.valor).length}`).join(', ')}>
            {ESTADOS.map((s) => <div key={s.valor} className={s.punto} style={{ width: `${(c.tareas.filter((t) => t.estado === s.valor).length / total) * 100}%` }} />)}
          </div>
          <ul className="mt-2 space-y-1">{ESTADOS.map((s) => <li key={s.valor} className="flex items-center gap-2 text-sm"><span className={`w-2.5 h-2.5 rounded-full ${s.punto}`} />{s.etiqueta}<span className="ml-auto font-medium">{c.tareas.filter((t) => t.estado === s.valor).length}</span></li>)}</ul>
          <p className="text-xs text-gray-600 mt-5 mb-2">Abiertas por prioridad</p>
          <ul className="space-y-2">{PRIORIDADES.map((p) => { const n = abiertas.filter((t) => t.prioridad === p).length; return (
            <li key={p} className="text-sm"><div className="flex justify-between mb-1"><span>{textoPrioridad[p]}</span><span className="font-medium">{n}</span></div>
              <div className="h-2 bg-gray-100 rounded-full"><div className={`h-2 rounded-full ${p === 'ALTA' ? 'bg-red-500' : p === 'MEDIA' ? 'bg-amber-500' : 'bg-green-500'}`} style={{ width: `${abiertas.length ? (n / abiertas.length) * 100 : 0}%` }} /></div></li>); })}</ul>
        </section>
      </div>
      <div className="grid lg:grid-cols-3 gap-6">
      <section className={`${tarjeta} p-6 lg:col-span-2`} aria-labelledby="progreso">
        <div className="flex justify-between mb-4"><h3 id="progreso" className="font-bold">Progreso de proyectos</h3><button onClick={() => navegar('proyectos')} className="text-sm text-indigo-700 hover:underline">Ver todos →</button></div>
        {c.proyectos.length === 0 && <Vacio icono={<IconoCarpeta />} titulo="Aún no tienes proyectos" texto="Crea uno desde la sección Proyectos." />}
        {c.proyectos.map((p) => (
          <button key={p.id} onClick={() => navegar(`proyectos/${p.id}`)} className="w-full text-left mb-4 last:mb-0 rounded-lg p-1 -m-1 hover:bg-gray-50">
            <div className="flex justify-between text-sm mb-1"><span className="font-medium">{p.nombre}</span><span className="text-gray-600">{p.avance}%</span></div>
            <div className="h-2 bg-gray-100 rounded-full"><div className="h-2 rounded-full bg-gradient-to-r from-indigo-500 to-purple-600" style={{ width: `${p.avance}%` }} /></div>
          </button>
        ))}
      </section>
      <section className={`${tarjeta} p-6`} aria-labelledby="actividad-reciente">
        <h3 id="actividad-reciente" className="font-bold mb-4 inline-flex items-center gap-2"><IconoActividad size={18} />Actividad reciente</h3>
        <ActividadReciente c={c} />
      </section>
      </div>
    </div>
  );
}
