import { FormEvent, useState } from 'react';
import { api, type TareaForm } from '../api';
import { mensajeError, nombreDe, type Ctx } from '../contexto';
import { IconoActividad, IconoCalendario, IconoCerrar, IconoCheck, IconoEditar, IconoEtiqueta, IconoGrafico, IconoMas, IconoPapelera, IconoVolver } from '../icons';
import { navegar } from '../ruta';
import { ESTADOS, type Estado, type Tarea } from '../types';
import { Avatar, boton, botonSecundario, campo, Etiqueta, fmt, Modal, tarjeta, colorPrioridad, textoPrioridad } from '../ui';
import { BadgeVencimiento, BarraFiltros, FechaLimite, FILTROS_VACIOS, filtrarTareas, FormTarea, type Filtros } from './comunes';
import { ActividadProyecto, ChipsEtiquetas, GestorEtiquetas, ProgresoPasos } from './organizacion';

export function Detalle({ c, id }: { c: Ctx; id: string }) {
  const p = c.proyectos.find((x) => x.id === id);
  const [nueva, setNueva] = useState(false);
  const [editando, setEditando] = useState(false);
  const [gestionEtiquetas, setGestionEtiquetas] = useState(false);
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_VACIOS);
  // Arrastrar y soltar: solo las tareas asignadas a uno mismo (RN-02). El selector de estado sigue como alternativa de teclado.
  const [arrastrada, setArrastrada] = useState<Tarea | null>(null);
  const [destino, setDestino] = useState<Estado | null>(null);
  if (!c.cargado) return <p className="text-gray-500">Cargando proyecto…</p>;
  if (!p) return <div className={`${tarjeta} p-6`}><p className="mb-3">Proyecto no encontrado o sin acceso.</p><button className={botonSecundario} onClick={() => navegar('proyectos')}>Volver a la lista</button></div>;
  const esCreador = p.creadorId === c.yo.id;
  const todas = c.tareas.filter((t) => t.proyectoId === p.id);
  const tareas = filtrarTareas(todas, filtros, c.yo.id);
  const fueraDelProyecto = c.usuarios.filter((u) => !p.miembros.some((m) => m.usuarioId === u.id));

  async function cambiar(t: Tarea, estado: Estado) {
    try { await api.cambiarEstado(t.id, estado, t.version); await c.recargar(); c.aviso('Estado actualizado'); }
    catch (err) { c.aviso(mensajeError(err), true); await c.recargar(); }
  }
  async function crear(f: TareaForm) {
    try { await api.crearTarea(p!.id, f); setNueva(false); await c.recargar(); c.aviso('Tarea creada'); }
    catch (err) { c.aviso(mensajeError(err), true); }
  }
  async function eliminarTarea(t: Tarea) {
    if (!(await c.confirmar({ titulo: 'Eliminar tarea', mensaje: <>Se eliminará «{t.titulo}» con sus comentarios y adjuntos. Esta acción no se puede deshacer.</>, accion: 'Eliminar tarea' }))) return;
    try { await api.eliminarTarea(t.id); await c.recargar(); c.aviso('Tarea eliminada'); } catch (err) { c.aviso(mensajeError(err), true); }
  }
  async function eliminarProyecto() {
    if (!(await c.confirmar({ titulo: 'Eliminar proyecto', mensaje: <>Se eliminará «{p!.nombre}». Solo es posible si todas sus tareas están completadas. Esta acción no se puede deshacer.</>, accion: 'Eliminar proyecto' }))) return;
    try { await api.eliminarProyecto(p!.id); await c.recargar(); navegar('proyectos'); c.aviso('Proyecto eliminado'); } catch (err) { c.aviso(mensajeError(err), true); }
  }
  async function miembro(accion: 'add' | 'del', uid: string) {
    if (accion === 'del' && !(await c.confirmar({ titulo: 'Quitar miembro', mensaje: <>{nombreDe(c, uid)} dejará el proyecto y sus tareas quedarán sin asignar.</>, accion: 'Quitar' }))) return;
    try { await (accion === 'add' ? api.agregarMiembro(p!.id, uid) : api.quitarMiembro(p!.id, uid)); await c.recargar(); c.aviso(accion === 'add' ? 'Miembro añadido' : 'Miembro quitado'); } catch (err) { c.aviso(mensajeError(err), true); }
  }

  return (
    <div className="space-y-6">
      <button onClick={() => navegar('proyectos')} className="inline-flex items-center gap-1 text-gray-600 hover:text-indigo-700"><IconoVolver size={16} />Volver a proyectos</button>
      <div className={`${tarjeta} p-6 flex flex-col sm:flex-row gap-4 sm:justify-between sm:items-start`}>
        <div className="flex gap-4 min-w-0"><div className="w-14 h-14 rounded-xl bg-indigo-500 text-white text-xl font-bold flex items-center justify-center shrink-0" aria-hidden="true">{p.nombre[0]}</div>
          <div className="min-w-0"><h2 className="text-2xl font-bold break-words">{p.nombre}</h2><p className="text-gray-600 break-words">{p.descripcion}</p>
            <p className="text-sm text-gray-600 mt-2 flex flex-wrap gap-x-4 gap-y-1"><span className="inline-flex items-center gap-1"><IconoCalendario size={15} />{fmt(p.fechaLimite)}</span><span className="inline-flex items-center gap-1"><IconoGrafico size={15} />{p.avance}% completado</span><span className="inline-flex items-center gap-1"><IconoCheck size={15} />{p.completadas}/{p.totalTareas} tareas</span></p>
            <div className="h-2 bg-gray-100 rounded-full mt-3 max-w-md"><div className="h-2 rounded-full bg-gradient-to-r from-indigo-500 to-purple-600" style={{ width: `${p.avance}%` }} /></div></div></div>
        {esCreador && <div className="flex gap-2 shrink-0">
          <button onClick={() => setGestionEtiquetas(true)} className="inline-flex items-center gap-1 text-sm text-gray-700 hover:bg-gray-100 px-3 py-1.5 rounded-lg" aria-label="Etiquetas del proyecto"><IconoEtiqueta size={16} />Etiquetas</button>
          <button onClick={() => setEditando(true)} className="inline-flex items-center gap-1 text-sm text-gray-700 hover:bg-gray-100 px-3 py-1.5 rounded-lg" aria-label="Editar proyecto"><IconoEditar size={16} />Editar</button>
          <button onClick={eliminarProyecto} className="inline-flex items-center gap-1 text-sm text-red-700 hover:bg-red-50 px-3 py-1.5 rounded-lg" aria-label="Eliminar proyecto"><IconoPapelera size={16} />Eliminar</button></div>}
      </div>
      <div className={`${tarjeta} p-6`}>
        <h3 className="font-bold">Participantes del equipo</h3><p className="text-xs text-gray-600 mb-3">Miembros asignados a este proyecto</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {p.miembros.map((m) => (
            <div key={m.usuarioId} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl"><Avatar nombre={m.nombre} /><div className="flex-1 min-w-0"><div className="font-medium text-sm truncate">{m.nombre}</div><div className="text-xs text-gray-600">{c.usuarios.find((u) => u.id === m.usuarioId)?.cargo}</div></div>
              {m.rol === 'CREADOR' ? <Etiqueta texto="Creador" clase="bg-indigo-100 text-indigo-800" /> : esCreador && <button onClick={() => miembro('del', m.usuarioId)} aria-label={`Quitar a ${m.nombre}`} className="text-gray-500 hover:text-red-700 p-1 rounded"><IconoCerrar size={16} /></button>}</div>
          ))}
        </div>
        {esCreador && fueraDelProyecto.length > 0 && (
          <div className="mt-3 flex gap-2 items-center text-sm flex-wrap"><label htmlFor="addm">Añadir miembro:</label>
            <select id="addm" className="border rounded-lg px-2 py-1" defaultValue="" onChange={(e) => { if (e.target.value) { miembro('add', e.target.value); e.target.value = ''; } }}><option value="">Elegir…</option>{fueraDelProyecto.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select></div>
        )}
      </div>
      <div className="flex justify-between items-center gap-3"><h3 className="text-xl font-bold">Tablero de tareas</h3><button className={boton} onClick={() => setNueva(true)}><IconoMas />Nueva tarea</button></div>
      <BarraFiltros c={c} f={filtros} setF={setFiltros} conProyecto={false} conEstado={false} total={todas.length} visibles={tareas.length} proyectoId={p.id} />
      <div className="grid md:grid-cols-3 gap-4">
        {ESTADOS.map((col) => {
          const lista = tareas.filter((t) => t.estado === col.valor);
          return (
            <section key={col.valor} aria-label={col.etiqueta} data-columna={col.valor}
              className={`rounded-2xl p-3 transition ${destino === col.valor && arrastrada && arrastrada.estado !== col.valor ? 'bg-indigo-100 ring-2 ring-indigo-400' : 'bg-gray-100/70'}`}
              onDragOver={(e) => { if (!arrastrada || arrastrada.estado === col.valor) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDestino(col.valor); }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDestino(null); }}
              onDrop={(e) => { e.preventDefault(); const t = arrastrada; setArrastrada(null); setDestino(null); if (t && t.estado !== col.valor) cambiar(t, col.valor); }}>
              <h4 className="font-semibold text-sm flex items-center gap-2 mb-3 px-1"><span className={`w-3 h-3 rounded-full ${col.punto}`} aria-hidden="true" />{col.etiqueta}<span className="bg-white text-xs rounded-full px-2">{lista.length}</span></h4>
              <div className="space-y-3">
                {lista.length === 0 && <p className="text-xs text-gray-500 text-center py-4 border border-dashed border-gray-300 rounded-xl">Sin tareas</p>}
                {lista.map((t) => {
                  const mia = t.asignadoId === c.yo.id;
                  return (
                    <article key={t.id} className={`bg-white rounded-xl p-4 shadow-sm ${mia ? 'cursor-grab active:cursor-grabbing' : ''} ${arrastrada?.id === t.id ? 'opacity-50' : ''}`} data-testid="tarea" data-id={t.id}
                      draggable={mia} title={mia ? 'Arrastra la tarjeta a otra columna para cambiar su estado' : undefined}
                      onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t.id); setArrastrada(t); }}
                      onDragEnd={() => { setArrastrada(null); setDestino(null); }}>
                      <div className="flex justify-between gap-2"><div className="flex flex-wrap gap-1"><Etiqueta texto={textoPrioridad[t.prioridad]} clase={colorPrioridad[t.prioridad]} /><BadgeVencimiento t={t} /></div>{esCreador && <button onClick={() => eliminarTarea(t)} aria-label={`Eliminar ${t.titulo}`} className="text-gray-500 hover:text-red-700 p-0.5 rounded"><IconoPapelera size={16} /></button>}</div>
                      <h5 className="font-semibold mt-2 break-words"><button onClick={() => c.abrirTarea(t.id)} className="text-left hover:text-indigo-700 hover:underline">{t.titulo}</button></h5>
                      {t.descripcion && <p className="text-xs text-gray-600 line-clamp-2 break-words">{t.descripcion}</p>}
                      {((t.etiquetasIds ?? []).length > 0 || (t.checklistTotal ?? 0) > 0) && <div className="flex flex-wrap items-center gap-1.5 mt-2"><ChipsEtiquetas c={c} t={t} /><ProgresoPasos t={t} /></div>}
                      <div className="flex justify-between items-center mt-3 text-xs text-gray-700 gap-2"><span className="flex items-center gap-1.5 min-w-0">{t.asignadoId && <Avatar nombre={nombreDe(c, t.asignadoId)} size={22} />}<span className="truncate">{nombreDe(c, t.asignadoId).split(' ')[0]}</span></span>{t.fechaLimite && <FechaLimite t={t} />}</div>
                      <select aria-label={`Estado de ${t.titulo}`} value={t.estado} disabled={!mia} title={mia ? 'Cambiar estado' : 'Solo el usuario asignado puede cambiar el estado'} onChange={(e) => cambiar(t, e.target.value as Estado)} className="mt-3 w-full text-xs border border-gray-200 rounded-lg px-2 py-1.5 disabled:bg-gray-50 disabled:text-gray-500">
                        {ESTADOS.map((e) => <option key={e.valor} value={e.valor}>{e.etiqueta}</option>)}
                      </select>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      <section className={`${tarjeta} p-6`} aria-labelledby="actividad-proyecto">
        <h3 id="actividad-proyecto" className="font-bold mb-1 inline-flex items-center gap-2"><IconoActividad size={18} />Actividad del proyecto</h3>
        <p className="text-xs text-gray-600 mb-4">Lo último que hizo el equipo en este proyecto</p>
        <ActividadProyecto c={c} proyectoId={p.id} />
      </section>
      {gestionEtiquetas && <GestorEtiquetas c={c} proyecto={p} onClose={() => setGestionEtiquetas(false)} />}
      {nueva && <FormTarea titulo="Nueva tarea" accion="Crear tarea" miembros={p.miembros} aviso={c.aviso} onClose={() => setNueva(false)} onGuardar={crear} />}
      {editando && <EditarProyecto c={c} proyecto={p} onClose={() => setEditando(false)} />}
    </div>
  );
}

function EditarProyecto({ c, proyecto, onClose }: { c: Ctx; proyecto: { id: string; nombre: string; descripcion: string; fechaLimite: string }; onClose: () => void }) {
  const [f, setF] = useState({ nombre: proyecto.nombre, descripcion: proyecto.descripcion, fechaLimite: proyecto.fechaLimite || '' });
  const [enviando, setEnviando] = useState(false);
  async function guardar(e: FormEvent) {
    e.preventDefault(); if (enviando) return; setEnviando(true);
    try { await api.editarProyecto(proyecto.id, f); await c.recargar(); onClose(); c.aviso('Proyecto actualizado'); }
    catch (err) { c.aviso(mensajeError(err), true); } finally { setEnviando(false); }
  }
  return (
    <Modal titulo="Editar proyecto" onClose={onClose}>
      <form onSubmit={guardar} className="space-y-3">
        <div><label htmlFor="epn" className="text-sm font-medium">Nombre</label><input id="epn" className={campo} maxLength={255} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} required /></div>
        <div><label htmlFor="epd" className="text-sm font-medium">Descripción</label><textarea id="epd" rows={3} maxLength={1000} className={campo} value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></div>
        <div><label htmlFor="epf" className="text-sm font-medium">Fecha límite</label><input id="epf" type="date" className={campo} value={f.fechaLimite} onChange={(e) => setF({ ...f, fechaLimite: e.target.value })} /></div>
        <button className={`${boton} w-full`} disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar cambios'}</button>
      </form>
    </Modal>
  );
}
