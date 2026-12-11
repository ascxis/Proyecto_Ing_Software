import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { mensajeError, proyectoDe, type Ctx } from '../contexto';
import { IconoActividad, IconoPapelera, IconoPasos } from '../icons';
import { COLORES_ETIQUETA, MAX_ETIQUETAS, MAX_PASOS, type Actividad, type ChecklistItem, type ColorEtiqueta, type Etiqueta, type Proyecto, type Tarea } from '../types';
import { boton, campoChico, fmtFechaHora, Modal } from '../ui';

/* Checklist, etiquetas e historial de actividad (TaskFlow Plus). */

function useLista<T>(cargar: () => Promise<T[]>, deps: unknown[]) {
  const [lista, setLista] = useState<T[] | null>(null); const [error, setError] = useState('');
  const recargar = useCallback(async () => { try { setLista(await cargar()); setError(''); } catch (err) { setError(mensajeError(err)); setLista([]); } }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { recargar(); }, [recargar]);
  return { lista, error, recargar };
}

/* ---------- Etiquetas ---------- */

export function etiquetasDe(c: Ctx, t: Tarea): Etiqueta[] {
  const p = proyectoDe(c, t.proyectoId);
  return (t.etiquetasIds ?? []).map((id) => p?.etiquetas?.find((e) => e.id === id)).filter((e): e is Etiqueta => !!e);
}

export function ChipEtiqueta({ e }: { e: Pick<Etiqueta, 'nombre' | 'color'> }) {
  const col = COLORES_ETIQUETA[e.color] ?? COLORES_ETIQUETA.gris;
  return <span className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${col.chip}`}><span className={`w-1.5 h-1.5 rounded-full ${col.punto}`} aria-hidden="true" />{e.nombre}</span>;
}

export function ChipsEtiquetas({ c, t }: { c: Ctx; t: Tarea }) {
  const lista = etiquetasDe(c, t);
  if (lista.length === 0) return null;
  return <div className="flex flex-wrap gap-1" aria-label="Etiquetas">{lista.map((e) => <ChipEtiqueta key={e.id} e={e} />)}</div>;
}

/** Elegir las etiquetas de una tarea (solo el creador del proyecto). */
export function SelectorEtiquetas({ c, t, proyecto, onClose }: { c: Ctx; t: Tarea; proyecto: Proyecto; onClose: () => void }) {
  const [marcadas, setMarcadas] = useState<string[]>(t.etiquetasIds ?? []);
  const [enviando, setEnviando] = useState(false);
  const todas = proyecto.etiquetas ?? [];
  async function guardar() {
    setEnviando(true);
    try { await api.etiquetarTarea(t.id, marcadas); await c.recargar(); onClose(); c.aviso('Etiquetas actualizadas'); }
    catch (err) { c.aviso(mensajeError(err), true); } finally { setEnviando(false); }
  }
  return (
    <Modal titulo="Etiquetas de la tarea" onClose={onClose}>
      {todas.length === 0 ? <p className="text-sm text-gray-600">Este proyecto aún no tiene etiquetas. Créalas desde el proyecto con el botón «Etiquetas».</p> : (
        <fieldset className="space-y-1.5"><legend className="sr-only">Etiquetas disponibles</legend>
          {todas.map((e) => (
            <label key={e.id} className="flex items-center gap-2 p-2 rounded-lg hover:bg-gray-50 cursor-pointer">
              <input type="checkbox" checked={marcadas.includes(e.id)} onChange={(ev) => setMarcadas(ev.target.checked ? [...marcadas, e.id] : marcadas.filter((x) => x !== e.id))} />
              <ChipEtiqueta e={e} />
            </label>))}
        </fieldset>)}
      {todas.length > 0 && <button onClick={guardar} disabled={enviando} className={`${boton} w-full mt-4`}>{enviando ? 'Guardando…' : 'Guardar etiquetas'}</button>}
    </Modal>
  );
}

/** Selector de color (componente estable: si se definiera dentro del gestor se volvería a montar en cada render). */
function Colores({ valor, cambiar, nombreGrupo }: { valor: ColorEtiqueta; cambiar: (c: ColorEtiqueta) => void; nombreGrupo: string }) {
  return (
    <div role="radiogroup" aria-label="Color" className="flex flex-wrap gap-1.5">
      {(Object.keys(COLORES_ETIQUETA) as ColorEtiqueta[]).map((k) => (
        <label key={k} title={COLORES_ETIQUETA[k].nombre} className={`w-7 h-7 rounded-full flex items-center justify-center cursor-pointer ring-offset-2 ${valor === k ? 'ring-2 ring-gray-800' : ''}`}>
          <input type="radio" name={nombreGrupo} value={k} checked={valor === k} onChange={() => cambiar(k)} className="sr-only" aria-label={COLORES_ETIQUETA[k].nombre} />
          <span className={`w-5 h-5 rounded-full ${COLORES_ETIQUETA[k].punto}`} aria-hidden="true" />
        </label>))}
    </div>)
}

/** Crear, renombrar y borrar las etiquetas del proyecto (solo el creador). */
export function GestorEtiquetas({ c, proyecto, onClose }: { c: Ctx; proyecto: Proyecto; onClose: () => void }) {
  const lista = proyecto.etiquetas ?? [];
  const [nombre, setNombre] = useState(''); const [color, setColor] = useState<ColorEtiqueta>('azul');
  const [editando, setEditando] = useState<{ id: string; nombre: string; color: ColorEtiqueta } | null>(null);
  async function crear(e: FormEvent) {
    e.preventDefault(); const limpio = nombre.trim(); if (!limpio) return;
    try { await api.crearEtiqueta(proyecto.id, { nombre: limpio, color }); setNombre(''); await c.recargar(); c.aviso(`Etiqueta «${limpio}» creada`); }
    catch (err) { c.aviso(mensajeError(err), true); }
  }
  async function guardar(e: FormEvent) {
    e.preventDefault(); if (!editando) return;
    try { await api.editarEtiqueta(editando.id, { nombre: editando.nombre.trim(), color: editando.color }); setEditando(null); await c.recargar(); c.aviso('Etiqueta actualizada'); }
    catch (err) { c.aviso(mensajeError(err), true); }
  }
  async function borrar(et: Etiqueta) {
    if (!(await c.confirmar({ titulo: 'Eliminar etiqueta', mensaje: <>Se quitará «{et.nombre}» de todas las tareas del proyecto.</>, accion: 'Eliminar' }))) return;
    try { await api.eliminarEtiqueta(et.id); await c.recargar(); c.aviso('Etiqueta eliminada'); } catch (err) { c.aviso(mensajeError(err), true); }
  }
  return (
    <Modal titulo="Etiquetas del proyecto" onClose={onClose}>
      <ul className="space-y-1.5 mb-4">
        {lista.length === 0 && <li className="text-sm text-gray-600">Aún no hay etiquetas.</li>}
        {lista.map((et) => editando?.id === et.id ? (
          <li key={et.id}><form onSubmit={guardar} className="space-y-2 p-2 bg-gray-50 rounded-lg">
            <input aria-label="Nombre de la etiqueta" className={`${campoChico} w-full`} maxLength={40} value={editando.nombre} onChange={(e) => setEditando({ ...editando, nombre: e.target.value })} required />
            <Colores valor={editando.color} cambiar={(k) => setEditando({ ...editando, color: k })} nombreGrupo="color-editar" />
            <div className="flex gap-2"><button className={`${boton} py-1.5 text-sm`}>Guardar</button><button type="button" onClick={() => setEditando(null)} className="text-sm text-gray-700 px-3">Cancelar</button></div>
          </form></li>
        ) : (
          <li key={et.id} className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-gray-50">
            <ChipEtiqueta e={et} /><span className="flex-1" />
            <button onClick={() => setEditando({ id: et.id, nombre: et.nombre, color: et.color })} className="text-xs text-indigo-700 hover:underline px-1" aria-label={`Editar etiqueta ${et.nombre}`}>Editar</button>
            <button onClick={() => borrar(et)} className="p-1 rounded text-gray-500 hover:text-red-700" aria-label={`Eliminar etiqueta ${et.nombre}`}><IconoPapelera size={15} /></button>
          </li>))}
      </ul>
      {lista.length < MAX_ETIQUETAS ? (
        <form onSubmit={crear} className="space-y-2 border-t pt-4">
          <label htmlFor="nueva-etiqueta" className="text-sm font-medium">Nueva etiqueta</label>
          <input id="nueva-etiqueta" className={`${campoChico} w-full`} maxLength={40} placeholder="Ej.: Frontend, Urgente, Diseño" value={nombre} onChange={(e) => setNombre(e.target.value)} />
          <Colores valor={color} cambiar={setColor} nombreGrupo="color-nueva" />
          <button className={`${boton} w-full`} disabled={!nombre.trim()}>Crear etiqueta</button>
        </form>) : <p className="text-xs text-gray-600 border-t pt-3">Se alcanzó el máximo de {MAX_ETIQUETAS} etiquetas.</p>}
    </Modal>
  );
}

/* ---------- Checklist ---------- */

export function ProgresoPasos({ t }: { t: Tarea }) {
  const total = t.checklistTotal ?? 0, hechos = t.checklistHechos ?? 0;
  if (!total) return null;
  const completo = hechos === total;
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] ${completo ? 'text-green-700' : 'text-gray-600'}`} title={`${hechos} de ${total} pasos hechos`} data-testid="progreso-pasos">
      <IconoPasos size={13} />{hechos}/{total}
      <span className="w-10 h-1 bg-gray-200 rounded-full overflow-hidden" aria-hidden="true"><span className={`block h-1 ${completo ? 'bg-green-600' : 'bg-indigo-500'}`} style={{ width: `${(hechos / total) * 100}%` }} /></span>
    </span>);
}

export function Checklist({ c, t, puedeEditar }: { c: Ctx; t: Tarea; puedeEditar: boolean }) {
  const { lista, error, recargar } = useLista<ChecklistItem>(() => api.checklist(t.id), [t.id]);
  const [texto, setTexto] = useState(''); const [enviando, setEnviando] = useState(false);
  const [editando, setEditando] = useState<{ id: string; texto: string } | null>(null);
  const hechos = lista?.filter((p) => p.hecho).length ?? 0, total = lista?.length ?? 0;
  const sincronizar = async () => { await recargar(); await c.recargar(); };   // el progreso también se ve en las tarjetas
  async function agregar(e: FormEvent) {
    e.preventDefault(); const limpio = texto.trim(); if (!limpio || enviando) return;
    setEnviando(true);
    try { await api.agregarPaso(t.id, limpio); setTexto(''); await sincronizar(); } catch (err) { c.aviso(mensajeError(err), true); } finally { setEnviando(false); }
  }
  async function marcar(p: ChecklistItem) { try { await api.editarPaso(p.id, { hecho: !p.hecho }); await sincronizar(); } catch (err) { c.aviso(mensajeError(err), true); } }
  async function renombrar(e: FormEvent) {
    e.preventDefault(); if (!editando) return;
    try { await api.editarPaso(editando.id, { texto: editando.texto.trim() }); setEditando(null); await recargar(); } catch (err) { c.aviso(mensajeError(err), true); }
  }
  async function borrar(p: ChecklistItem) { try { await api.eliminarPaso(p.id); await sincronizar(); } catch (err) { c.aviso(mensajeError(err), true); } }
  return (
    <section aria-labelledby="titulo-checklist">
      <div className="flex items-center justify-between mb-2">
        <h3 id="titulo-checklist" className="text-sm font-semibold inline-flex items-center gap-1.5"><IconoPasos size={16} />Checklist {total > 0 && <span className="text-gray-500 font-normal">({hechos}/{total})</span>}</h3>
      </div>
      {total > 0 && <div className="h-1.5 bg-gray-100 rounded-full mb-2" role="progressbar" aria-label="Progreso del checklist" aria-valuemin={0} aria-valuemax={total} aria-valuenow={hechos}><div className="h-1.5 rounded-full bg-green-600 transition-all" style={{ width: `${(hechos / total) * 100}%` }} /></div>}
      {error && <p className="text-sm text-red-700 bg-red-50 p-2 rounded-lg mb-2">{error}</p>}
      <ul className="space-y-1">
        {lista?.map((p) => editando?.id === p.id ? (
          <li key={p.id}><form onSubmit={renombrar} className="flex gap-2"><input aria-label="Texto del paso" className={`${campoChico} flex-1`} maxLength={255} value={editando.texto} onChange={(e) => setEditando({ ...editando, texto: e.target.value })} autoFocus required />
            <button className="text-sm text-indigo-700 px-2">Guardar</button><button type="button" className="text-sm text-gray-600 px-1" onClick={() => setEditando(null)}>Cancelar</button></form></li>
        ) : (
          <li key={p.id} className="group flex items-start gap-2 rounded-lg px-1.5 py-1 hover:bg-gray-50" data-testid="paso">
            <input type="checkbox" className="mt-0.5" checked={p.hecho} disabled={!puedeEditar} onChange={() => marcar(p)} aria-label={`${p.hecho ? 'Desmarcar' : 'Marcar'} «${p.texto}»`} />
            <span className={`flex-1 text-sm break-words ${p.hecho ? 'line-through text-gray-500' : 'text-gray-800'}`}>{p.texto}</span>
            {puedeEditar && <span className="flex gap-1 opacity-100 sm:opacity-0 group-hover:opacity-100 focus-within:opacity-100">
              <button onClick={() => setEditando({ id: p.id, texto: p.texto })} className="text-xs text-indigo-700 hover:underline" aria-label={`Editar paso ${p.texto}`}>Editar</button>
              <button onClick={() => borrar(p)} className="p-0.5 text-gray-500 hover:text-red-700" aria-label={`Eliminar paso ${p.texto}`}><IconoPapelera size={14} /></button></span>}
          </li>))}
      </ul>
      {lista && total === 0 && !puedeEditar && <p className="text-sm text-gray-500">Sin pasos.</p>}
      {puedeEditar && total < MAX_PASOS && (
        <form onSubmit={agregar} className="flex gap-2 mt-2">
          <input aria-label="Nuevo paso" placeholder="Añadir un paso…" maxLength={255} className={`${campoChico} flex-1`} value={texto} onChange={(e) => setTexto(e.target.value)} />
          <button className={`${boton} py-2 px-4 text-sm`} disabled={enviando || !texto.trim()}>Añadir</button>
        </form>)}
    </section>
  );
}

/* ---------- Actividad ---------- */

const ICONO_TIPO: Record<string, string> = {
  TAREA_CREADA: 'bg-indigo-500', TAREA_EDITADA: 'bg-sky-500', ESTADO_CAMBIADO: 'bg-blue-600', TAREA_ELIMINADA: 'bg-red-500', COMENTARIO: 'bg-violet-500',
  ADJUNTO_SUBIDO: 'bg-teal-500', ADJUNTO_ELIMINADO: 'bg-gray-400', PASO_COMPLETADO: 'bg-green-600', ETIQUETAS_CAMBIADAS: 'bg-pink-500',
  PROYECTO_CREADO: 'bg-indigo-600', PROYECTO_EDITADO: 'bg-sky-600', MIEMBRO_AGREGADO: 'bg-emerald-500', MIEMBRO_QUITADO: 'bg-orange-500',
};

export function hace(ms: number) {
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return 'hace un momento';
  const m = Math.round(s / 60); if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60); if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24); if (d < 7) return `hace ${d} día${d === 1 ? '' : 's'}`;
  return fmtFechaHora(ms);
}

export function ListaActividad({ items, vacio = 'Sin actividad todavía.', onAbrir }: { items: Actividad[] | null; vacio?: string; onAbrir?: (a: Actividad) => void }) {
  if (items === null) return <p className="text-sm text-gray-500">Cargando actividad…</p>;
  if (items.length === 0) return <p className="text-sm text-gray-500">{vacio}</p>;
  return (
    <ol className="relative border-l border-gray-200 ml-1.5 space-y-3" aria-label="Actividad">
      {items.map((a) => (
        <li key={a.id} className="ml-4" data-testid="actividad">
          <span className={`absolute -left-[5px] mt-1.5 w-2.5 h-2.5 rounded-full ring-2 ring-white ${ICONO_TIPO[a.tipo] ?? 'bg-gray-400'}`} aria-hidden="true" />
          {onAbrir && a.tipo !== 'TAREA_ELIMINADA' && a.tareaId
            ? <button onClick={() => onAbrir(a)} className="text-sm text-left text-gray-800 hover:text-indigo-700 break-words">{a.detalle}</button>
            : <p className="text-sm text-gray-800 break-words">{a.detalle}</p>}
          <p className="text-xs text-gray-500"><time dateTime={new Date(a.creadoEn).toISOString()} title={fmtFechaHora(a.creadoEn)}>{hace(a.creadoEn)}</time></p>
        </li>))}
    </ol>
  );
}

export function HistorialTarea({ t, refresco = 0 }: { t: Tarea; refresco?: number }) {
  const { lista, error } = useLista<Actividad>(() => api.actividadTarea(t.id), [t.id, t.version, t.checklistHechos, (t.etiquetasIds ?? []).join(), refresco]);
  return (
    <section aria-labelledby="titulo-historial">
      <h3 id="titulo-historial" className="text-sm font-semibold mb-2 inline-flex items-center gap-1.5"><IconoActividad size={16} />Historial</h3>
      {error ? <p className="text-sm text-red-700">{error}</p> : <ListaActividad items={lista} vacio="Sin cambios registrados." />}
    </section>
  );
}

export function ActividadProyecto({ c, proyectoId }: { c: Ctx; proyectoId: string }) {
  const firma = c.tareas.filter((t) => t.proyectoId === proyectoId).map((t) => `${t.id}:${t.version}:${t.checklistHechos ?? 0}`).join();
  const { lista, error } = useLista<Actividad>(() => api.actividadProyecto(proyectoId, 30), [proyectoId, firma, c.proyectos]);
  const [todas, setTodas] = useState(false);
  const visibles = lista && !todas ? lista.slice(0, 8) : lista;
  return (
    <div>
      {error ? <p className="text-sm text-red-700">{error}</p> : <ListaActividad items={visibles} onAbrir={(a) => a.tareaId && c.tareas.some((t) => t.id === a.tareaId) && c.abrirTarea(a.tareaId)} />}
      {lista && lista.length > 8 && <button onClick={() => setTodas(!todas)} className="mt-3 text-sm text-indigo-700 hover:underline">{todas ? 'Ver menos' : `Ver más (${lista.length - 8})`}</button>}
    </div>
  );
}

export function ActividadReciente({ c }: { c: Ctx }) {
  const firma = c.tareas.map((t) => `${t.id}:${t.version}`).join() + c.proyectos.length;
  const { lista, error } = useLista<Actividad>(() => api.actividad(10), [firma]);
  return error ? <p className="text-sm text-red-700">{error}</p>
    : <ListaActividad items={lista} vacio="Cuando tu equipo trabaje, aquí verás lo último que pasó." onAbrir={(a) => a.tareaId && c.tareas.some((t) => t.id === a.tareaId) && c.abrirTarea(a.tareaId)} />;
}

