import { useState } from 'react';
import { nombreDe, proyectoDe, type Ctx } from '../contexto';
import { hoyInicio } from '../fechas';
import { IconoCronograma, IconoEquipo, IconoLista } from '../icons';
import { ESTADOS } from '../types';
import { Avatar, colorPrioridad, Esqueleto, Etiqueta, fmt, tarjeta, textoPrioridad, Vacio } from '../ui';
import { descargarTexto, tareasACsv } from '../csv';
import { IconoDescargar } from '../icons';
import { botonSecundario } from '../ui';
import { BadgeVencimiento, BarraFiltros, FechaLimite, FILTROS_VACIOS, filtrarTareas, type Filtros } from './comunes';
import { ChipsEtiquetas, ProgresoPasos } from './organizacion';

/* ---------- Todas las tareas: búsqueda, filtros y orden; tabla en escritorio y tarjetas en celular ---------- */
export function Tareas({ c }: { c: Ctx }) {
  const [f, setF] = useState<Filtros>(FILTROS_VACIOS);
  if (!c.cargado) return <Esqueleto className="h-80" />;
  const lista = filtrarTareas(c.tareas, f, c.yo.id);
  const estado = (e: string) => ESTADOS.find((s) => s.valor === e)!;
  return (
    <div className="space-y-4">
      <div className={`${tarjeta} p-4`}><BarraFiltros c={c} f={f} setF={setF} total={c.tareas.length} visibles={lista.length} />
        {lista.length > 0 && <button onClick={() => { descargarTexto(`tareas-${new Date().toISOString().slice(0, 10)}.csv`, tareasACsv(c, lista)); c.aviso(`Exportadas ${lista.length} tareas a CSV`); }} className={`${botonSecundario} mt-3 py-1.5 text-sm`}><IconoDescargar size={16} />Exportar CSV</button>}</div>
      {c.tareas.length === 0 ? <div className={tarjeta}><Vacio icono={<IconoLista />} titulo="No hay tareas todavía" texto="Las tareas se crean dentro de un proyecto." /></div>
        : lista.length === 0 ? <div className={tarjeta}><Vacio icono={<IconoLista />} titulo="Ninguna tarea coincide con los filtros" /></div> : (<>
        <div className={`${tarjeta} p-6 overflow-x-auto hidden md:block`}>
          <table className="w-full text-sm"><caption className="sr-only">Tareas de tus proyectos</caption>
            <thead><tr className="text-left text-gray-600 border-b"><th scope="col" className="py-2">Tarea</th><th scope="col">Proyecto</th><th scope="col">Asignado</th><th scope="col">Prioridad</th><th scope="col">Estado</th><th scope="col">Fecha límite</th></tr></thead>
            <tbody>{lista.map((t) => (
              <tr key={t.id} className="border-b border-gray-50 hover:bg-gray-50"><td className="py-3 pr-3 font-medium max-w-xs"><button onClick={() => c.abrirTarea(t.id)} className="text-left hover:text-indigo-700 hover:underline break-words">{t.titulo}</button><div className="flex flex-wrap gap-1 mt-1"><ChipsEtiquetas c={c} t={t} /><ProgresoPasos t={t} /></div></td><td className="pr-3">{proyectoDe(c, t.proyectoId)?.nombre}</td><td className="pr-3">{nombreDe(c, t.asignadoId)}</td>
                <td><Etiqueta texto={textoPrioridad[t.prioridad]} clase={colorPrioridad[t.prioridad]} /></td><td><span className="inline-flex items-center gap-1.5"><span className={`w-2 h-2 rounded-full ${estado(t.estado).punto}`} aria-hidden="true" />{estado(t.estado).etiqueta}</span></td><td><div className="flex flex-col gap-1 items-start">{t.fechaLimite ? <FechaLimite t={t} /> : '-'}<BadgeVencimiento t={t} /></div></td></tr>))}</tbody></table>
        </div>
        <ul className="md:hidden space-y-3" aria-label="Tareas">{lista.map((t) => (
          <li key={t.id} className={`${tarjeta} p-4`}>
            <div className="flex flex-wrap gap-1.5 mb-1.5"><Etiqueta texto={textoPrioridad[t.prioridad]} clase={colorPrioridad[t.prioridad]} /><Etiqueta texto={estado(t.estado).etiqueta} clase="bg-gray-100 text-gray-800" /><BadgeVencimiento t={t} /></div>
            <button onClick={() => c.abrirTarea(t.id)} className="font-semibold text-left break-words hover:text-indigo-700">{t.titulo}</button>
            <p className="text-xs text-gray-600 mt-1">{proyectoDe(c, t.proyectoId)?.nombre}</p>
            <div className="flex flex-wrap gap-1 mt-1.5"><ChipsEtiquetas c={c} t={t} /><ProgresoPasos t={t} /></div>
            <div className="flex justify-between text-xs text-gray-700 mt-2 gap-2"><span className="truncate">{nombreDe(c, t.asignadoId)}</span>{t.fechaLimite && <FechaLimite t={t} />}</div>
          </li>))}</ul>
      </>)}
    </div>
  );
}

/* ---------- Cronograma: barras hasta la fecha límite, legible también a 390 px ---------- */
export function Cronograma({ c }: { c: Ctx }) {
  if (!c.cargado) return <Esqueleto className="h-80" />;
  const conFecha = c.tareas.filter((t) => t.fechaLimite);
  if (conFecha.length === 0) return <div className={tarjeta}><Vacio icono={<IconoCronograma />} titulo="No hay tareas con fecha límite" texto="Asigna fechas a las tareas para verlas en la línea de tiempo." /></div>;
  const ts = conFecha.map((t) => new Date(t.fechaLimite + 'T00:00:00').getTime());
  const hoyMs = hoyInicio();
  const min = Math.min(...ts, hoyMs) - 864e5 * 3, max = Math.max(...ts, hoyMs + 864e5 * 7), rango = max - min || 1;
  const pos = (ms: number) => ((ms - min) / rango) * 100;
  const color = { PENDIENTE: 'bg-amber-600', EN_PROCESO: 'bg-blue-600', COMPLETADA: 'bg-green-600' } as const;
  return (
    <div className={`${tarjeta} p-4 sm:p-6`}>
      <div className="flex flex-wrap justify-between gap-3 mb-5"><div><h3 className="font-bold">Línea de tiempo de tareas</h3><p className="text-xs text-gray-600">Cada barra va de hoy (o de la fecha más antigua) hasta la fecha límite. La línea roja marca hoy.</p></div>
        <ul className="flex flex-wrap gap-3 text-xs" aria-label="Leyenda">{ESTADOS.map((s) => <li key={s.valor} className="inline-flex items-center gap-1.5"><span className={`w-3 h-3 rounded ${color[s.valor]}`} />{s.etiqueta}</li>)}</ul></div>
      <div className="hidden sm:flex text-[11px] text-gray-500 ml-52 mr-28 justify-between mb-1" aria-hidden="true"><span>{fmt(new Date(min).toISOString().slice(0, 10))}</span><span>{fmt(new Date(max).toISOString().slice(0, 10))}</span></div>
      {c.proyectos.filter((p) => conFecha.some((t) => t.proyectoId === p.id)).map((p) => (
        <section key={p.id} className="mb-6" aria-label={`Cronograma de ${p.nombre}`}><h4 className="font-semibold text-sm mb-2">{p.nombre}</h4>
          <ul className="space-y-2">{conFecha.filter((t) => t.proyectoId === p.id).sort((a, b) => a.fechaLimite.localeCompare(b.fechaLimite)).map((t) => {
            const fin = pos(new Date(t.fechaLimite + 'T00:00:00').getTime()), inicio = Math.min(pos(hoyMs), fin);
            return (
              <li key={t.id} className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
                <button onClick={() => c.abrirTarea(t.id)} className="sm:w-48 text-xs text-left truncate hover:text-indigo-700" title={t.titulo}>{t.titulo}</button>
                <div className="relative w-full sm:w-auto sm:flex-1 h-4 shrink-0 bg-gray-100 rounded" role="img" aria-label={`${t.titulo}: ${ESTADOS.find((s) => s.valor === t.estado)!.etiqueta}, vence ${fmt(t.fechaLimite)}`}>
                  <div className="absolute top-0 bottom-0 w-0.5 bg-red-500" style={{ left: `${pos(hoyMs)}%` }} title="Hoy" />
                  <div className={`absolute top-0.5 bottom-0.5 rounded ${color[t.estado]}`} style={{ left: `${inicio}%`, width: `${Math.max(fin - inicio, 1.5)}%` }} />
                </div>
                <div className="sm:w-24 text-xs text-gray-600 flex sm:block gap-2"><span>{fmt(t.fechaLimite)}</span> <BadgeVencimiento t={t} /></div>
              </li>);
          })}</ul></section>))}
    </div>
  );
}

/* ---------- Equipo ---------- */
export function Equipo({ c }: { c: Ctx }) {
  if (!c.cargado) return <Esqueleto className="h-60" />;
  if (c.usuarios.length === 0) return <div className={tarjeta}><Vacio icono={<IconoEquipo />} titulo="No hay personas registradas" /></div>;
  return (
    <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
      {c.usuarios.map((u) => {
        const mias = c.tareas.filter((t) => t.asignadoId === u.id), ok = mias.filter((t) => t.estado === 'COMPLETADA').length;
        const pct = mias.length ? Math.round((ok / mias.length) * 100) : 0;
        return (
          <div key={u.id} className={`${tarjeta} p-5 flex gap-3`}><Avatar nombre={u.nombre} size={44} />
            <div className="min-w-0 flex-1"><div className="font-semibold truncate">{u.nombre}{u.id === c.yo.id && <span className="text-xs text-indigo-700 font-normal"> (tú)</span>}</div><div className="text-xs text-gray-600 truncate">{u.cargo} · {u.correo}</div>
              <div className="flex justify-between text-xs text-gray-700 mt-2"><span>{ok}/{mias.length} tareas completadas</span><span>{pct}%</span></div>
              <div className="h-1.5 bg-gray-100 rounded-full mt-1"><div className="h-1.5 rounded-full bg-green-500" style={{ width: `${pct}%` }} /></div></div></div>);
      })}
    </div>
  );
}
