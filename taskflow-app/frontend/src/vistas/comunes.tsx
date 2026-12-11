import { FormEvent, useId, useState } from 'react';
import type { TareaForm } from '../api';
import { nombreDe, type Ctx } from '../contexto';
import { vencimiento } from '../fechas';
import { IconoBuscar, IconoCalendario, IconoFiltro, IconoReloj } from '../icons';
import { ESTADOS, MAX_TITULO, PRIORIDADES, type Estado, type Miembro, type Prioridad, type Tarea } from '../types';
import { boton, campo, campoChico, Etiqueta, fmt, Modal, textoPrioridad } from '../ui';

export function BadgeVencimiento({ t }: { t: Pick<Tarea, 'fechaLimite' | 'estado'> }) {
  const v = vencimiento(t);
  return v ? <Etiqueta texto={v.texto} clase={v.clase} /> : null;
}

export function FechaLimite({ t }: { t: Pick<Tarea, 'fechaLimite' | 'estado'> }) {
  const v = vencimiento(t);
  return <span className={`inline-flex items-center gap-1 ${v?.tipo === 'vencida' ? 'text-red-700 font-medium' : ''}`}>{v ? <IconoReloj size={14} /> : <IconoCalendario size={14} />}{fmt(t.fechaLimite)}</span>;
}

/** Formulario de crear/editar tarea. Conserva lo escrito ante cualquier error y valida en vivo el límite del título. */
export function FormTarea({ titulo, inicial, miembros, accion, onClose, onGuardar, aviso }: {
  titulo: string; inicial?: Partial<TareaForm>; miembros: Miembro[]; accion: string;
  onClose: () => void; onGuardar: (f: TareaForm) => Promise<void>; aviso: Ctx['aviso'];
}) {
  const [f, setF] = useState<TareaForm>({ titulo: '', descripcion: '', prioridad: 'MEDIA', fechaLimite: '', asignadoId: null, ...inicial });
  const [enviando, setEnviando] = useState(false);
  const idAyuda = useId();
  const largo = f.titulo.trim().length, excede = largo > MAX_TITULO;
  async function enviar(e: FormEvent) {
    e.preventDefault(); if (enviando) return;
    if (excede) { aviso(`El título admite como máximo ${MAX_TITULO} caracteres`, true); return; }
    setEnviando(true);
    try { await onGuardar({ ...f, titulo: f.titulo.trim() }); } finally { setEnviando(false); }
  }
  return (
    <Modal titulo={titulo} onClose={onClose}>
      <form onSubmit={enviar} className="space-y-3" noValidate>
        <div>
          <label htmlFor="tt" className="text-sm font-medium">Título</label>
          <input id="tt" className={`${campo} ${excede ? 'border-red-400 focus:ring-red-400' : ''}`} value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} required aria-invalid={excede} aria-describedby={idAyuda} />
          <p id={idAyuda} className={`text-xs mt-1 text-right ${excede ? 'text-red-700 font-medium' : 'text-gray-500'}`}>{largo}/{MAX_TITULO}{excede ? ' · demasiado largo' : ''}</p>
        </div>
        <div><label htmlFor="td" className="text-sm font-medium">Descripción</label><textarea id="td" rows={3} className={campo} value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label htmlFor="tp" className="text-sm font-medium">Prioridad</label><select id="tp" className={campo} value={f.prioridad} onChange={(e) => setF({ ...f, prioridad: e.target.value as Prioridad })}>{PRIORIDADES.map((p) => <option key={p} value={p}>{textoPrioridad[p]}</option>)}</select></div>
          <div><label htmlFor="tf" className="text-sm font-medium">Fecha límite</label><input id="tf" type="date" className={campo} value={f.fechaLimite} onChange={(e) => setF({ ...f, fechaLimite: e.target.value })} /></div>
        </div>
        <div><label htmlFor="ta" className="text-sm font-medium">Asignar a</label><select id="ta" className={campo} value={f.asignadoId ?? ''} onChange={(e) => setF({ ...f, asignadoId: e.target.value || null })}><option value="">Sin asignar</option>{miembros.map((m) => <option key={m.usuarioId} value={m.usuarioId}>{m.nombre}</option>)}</select></div>
        <button className={`${boton} w-full`} disabled={enviando}>{enviando ? 'Guardando…' : accion}</button>
      </form>
    </Modal>
  );
}

/* ---------- Búsqueda, filtros y orden ---------- */
export interface Filtros { texto: string; estado: '' | Estado; prioridad: '' | Prioridad; proyecto: string; asignado: string; vencimiento: '' | 'vencidas' | 'proximas'; etiqueta: string; orden: 'fecha' | 'prioridad' | 'titulo' | 'estado' }
export const FILTROS_VACIOS: Filtros = { texto: '', estado: '', prioridad: '', proyecto: '', asignado: '', vencimiento: '', etiqueta: '', orden: 'fecha' };
const pesoPrioridad = { ALTA: 0, MEDIA: 1, BAJA: 2 } as const;
const pesoEstado = { PENDIENTE: 0, EN_PROCESO: 1, COMPLETADA: 2 } as const;
const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function filtrarTareas(lista: Tarea[], f: Filtros, yoId: string): Tarea[] {
  const q = normal(f.texto.trim());
  return lista.filter((t) => {
    if (q && !normal(`${t.titulo} ${t.descripcion}`).includes(q)) return false;
    if (f.estado && t.estado !== f.estado) return false;
    if (f.prioridad && t.prioridad !== f.prioridad) return false;
    if (f.proyecto && t.proyectoId !== f.proyecto) return false;
    if (f.etiqueta && !(t.etiquetasIds ?? []).includes(f.etiqueta)) return false;
    if (f.asignado === 'yo' && t.asignadoId !== yoId) return false;
    if (f.asignado === 'nadie' && t.asignadoId) return false;
    if (f.asignado && !['yo', 'nadie'].includes(f.asignado) && t.asignadoId !== f.asignado) return false;
    const v = vencimiento(t);
    if (f.vencimiento === 'vencidas' && v?.tipo !== 'vencida') return false;
    if (f.vencimiento === 'proximas' && !(v && v.tipo !== 'vencida')) return false;
    return true;
  }).sort((a, b) => {
    if (f.orden === 'titulo') return a.titulo.localeCompare(b.titulo, 'es');
    if (f.orden === 'prioridad') return pesoPrioridad[a.prioridad] - pesoPrioridad[b.prioridad];
    if (f.orden === 'estado') return pesoEstado[a.estado] - pesoEstado[b.estado];
    return (a.fechaLimite || '9999').localeCompare(b.fechaLimite || '9999');
  });
}

export function BarraFiltros({ c, f, setF, conProyecto = true, conEstado = true, total, visibles, proyectoId }: { c: Ctx; f: Filtros; setF: (f: Filtros) => void; conProyecto?: boolean; conEstado?: boolean; total: number; visibles: number; proyectoId?: string }) {
  // Etiquetas disponibles: las del proyecto actual (tablero) o las de todos los proyectos, con su nombre delante.
  const etiquetas = c.proyectos.filter((p) => !proyectoId || p.id === proyectoId).flatMap((p) => (p.etiquetas ?? []).map((e) => ({ id: e.id, texto: proyectoId ? e.nombre : `${p.nombre} · ${e.nombre}` })));
  const activos = Object.entries(f).filter(([k, v]) => k !== 'orden' && k !== 'texto' && v).length;
  const [abiertos, setAbiertos] = useState(false);
  return (
    <div className="flex flex-wrap gap-2 items-center" role="search" aria-label="Filtrar tareas">
      <div className="relative flex-1 min-w-[12rem]"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"><IconoBuscar size={16} /></span>
        <input type="search" aria-label="Buscar tareas" placeholder="Buscar por título o descripción" className={`${campoChico} w-full pl-9`} value={f.texto} onChange={(e) => setF({ ...f, texto: e.target.value })} /></div>
      <button type="button" onClick={() => setAbiertos(!abiertos)} aria-expanded={abiertos} aria-controls="filtros-extra" className={`${campoChico} md:hidden inline-flex items-center gap-1.5`}><IconoFiltro size={16} />Filtros{activos > 0 && <span className="bg-indigo-600 text-white text-[10px] rounded-full px-1.5">{activos}</span>}</button>
      <div id="filtros-extra" className={`${abiertos ? 'grid' : 'hidden'} grid-cols-2 gap-2 w-full md:flex md:flex-wrap md:w-auto md:items-center`}>
      {conEstado && <select aria-label="Filtrar por estado" className={campoChico} value={f.estado} onChange={(e) => setF({ ...f, estado: e.target.value as Filtros['estado'] })}><option value="">Todos los estados</option>{ESTADOS.map((s) => <option key={s.valor} value={s.valor}>{s.etiqueta}</option>)}</select>}
      <select aria-label="Filtrar por prioridad" className={campoChico} value={f.prioridad} onChange={(e) => setF({ ...f, prioridad: e.target.value as Filtros['prioridad'] })}><option value="">Toda prioridad</option>{PRIORIDADES.map((p) => <option key={p} value={p}>{textoPrioridad[p]}</option>)}</select>
      {conProyecto && <select aria-label="Filtrar por proyecto" className={campoChico} value={f.proyecto} onChange={(e) => setF({ ...f, proyecto: e.target.value })}><option value="">Todos los proyectos</option>{c.proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>}
      <select aria-label="Filtrar por asignado" className={campoChico} value={f.asignado} onChange={(e) => setF({ ...f, asignado: e.target.value })}><option value="">Cualquier persona</option><option value="yo">Asignadas a mí</option><option value="nadie">Sin asignar</option>{c.usuarios.filter((u) => u.id !== c.yo.id).map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select>
      {etiquetas.length > 0 && <select aria-label="Filtrar por etiqueta" className={campoChico} value={f.etiqueta} onChange={(e) => setF({ ...f, etiqueta: e.target.value })}><option value="">Cualquier etiqueta</option>{etiquetas.map((e) => <option key={e.id} value={e.id}>{e.texto}</option>)}</select>}
      <select aria-label="Filtrar por vencimiento" className={campoChico} value={f.vencimiento} onChange={(e) => setF({ ...f, vencimiento: e.target.value as Filtros['vencimiento'] })}><option value="">Cualquier fecha</option><option value="vencidas">Vencidas</option><option value="proximas">Vencen en 3 días</option></select>
      <select aria-label="Ordenar por" className={campoChico} value={f.orden} onChange={(e) => setF({ ...f, orden: e.target.value as Filtros['orden'] })}><option value="fecha">Ordenar: fecha límite</option><option value="prioridad">Ordenar: prioridad</option><option value="estado">Ordenar: estado</option><option value="titulo">Ordenar: título</option></select>
      {activos > 0 && <button type="button" onClick={() => setF({ ...FILTROS_VACIOS, texto: f.texto, orden: f.orden })} className="text-sm text-indigo-700 hover:underline px-2">Limpiar filtros</button>}
      </div>
      <p className="w-full text-xs text-gray-500" aria-live="polite">{visibles === total ? `${total} tareas` : `${visibles} de ${total} tareas`}</p>
    </div>
  );
}

export const asignadoTexto = (c: Ctx, t: Tarea) => nombreDe(c, t.asignadoId);
