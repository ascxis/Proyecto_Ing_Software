import { DragEvent, FormEvent, useCallback, useEffect, useId, useRef, useState } from 'react';
import { api, ApiError, type TareaForm } from '../api';
import { mensajeError, nombreDe, proyectoDe, type Ctx } from '../contexto';
import { IconoArchivo, IconoCalendario, IconoCarpeta, IconoCerrar, IconoClip, IconoComentario, IconoDescargar, IconoEditar, IconoEtiqueta, IconoPapelera, IconoUsuario } from '../icons';
import { navegar } from '../ruta';
import { ESTADOS, EXTENSIONES_ADJUNTO, MAX_ADJUNTO, type Adjunto, type Comentario, type Estado } from '../types';
import { Avatar, boton, botonSecundario, colorPrioridad, Etiqueta, fmtFechaHora, fmtTamano, textoPrioridad, useFocoAtrapado } from '../ui';
import { BadgeVencimiento, FechaLimite, FormTarea } from './comunes';
import { Checklist, ChipsEtiquetas, HistorialTarea, SelectorEtiquetas } from './organizacion';

/** Panel lateral con el detalle de una tarea: datos, edición, comentarios y adjuntos. Se abre con ?tarea=<id> en la URL. */
export function TareaPanel({ c, id, onClose }: { c: Ctx; id: string; onClose: () => void }) {
  const t = c.tareas.find((x) => x.id === id);
  const ref = useFocoAtrapado(onClose); const idTitulo = useId();
  // Versión de la tarea al abrir el formulario: se envía con el borrador para que una recarga intermedia no oculte un conflicto.
  const [editando, setEditando] = useState<number | null>(null);
  const [etiquetando, setEtiquetando] = useState(false);
  const [cambios, setCambios] = useState(0);   // comentarios/adjuntos: el historial se vuelve a pedir
  if (!t) {
    return (
      <div className="fixed inset-0 z-40 bg-black/30 flex justify-end" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Detalle de la tarea" className="bg-white w-full sm:max-w-xl h-full p-6 outline-none">
          <button onClick={onClose} aria-label="Cerrar" className="float-right p-1 rounded-lg hover:bg-gray-100"><IconoCerrar /></button>
          <p className="mt-10 text-gray-600">{c.cargado ? 'La tarea no existe o no tienes acceso.' : c.falloCarga ? 'No se pudieron cargar los datos. Usa «Reintentar» en la página.' : 'Cargando…'}</p>
        </div>
      </div>);
  }
  const p = proyectoDe(c, t.proyectoId);
  const esCreador = p?.creadorId === c.yo.id, esAsignado = t.asignadoId === c.yo.id;
  const tarea = t;

  async function cambiarEstado(estado: Estado) {
    try { await api.cambiarEstado(tarea.id, estado, tarea.version); await c.recargar(); c.aviso('Estado actualizado'); }
    catch (err) { c.aviso(mensajeError(err), true); await c.recargar(); }
  }
  async function guardar(f: TareaForm) {
    try { await api.editarTarea(tarea.id, f, editando ?? tarea.version); await c.recargar(); setEditando(null); c.aviso('Tarea actualizada'); }
    catch (err) {
      c.aviso(mensajeError(err), true);
      if (err instanceof ApiError && err.status === 409) { await c.recargar(); setEditando(null); }   // otra persona la cambió: se muestra la versión vigente
    }
  }
  async function eliminar() {
    if (!(await c.confirmar({ titulo: 'Eliminar tarea', mensaje: <>Se eliminará «{tarea.titulo}» con sus comentarios y adjuntos. Esta acción no se puede deshacer.</>, accion: 'Eliminar tarea' }))) return;
    try { await api.eliminarTarea(tarea.id); onClose(); await c.recargar(); c.aviso('Tarea eliminada'); } catch (err) { c.aviso(mensajeError(err), true); }
  }

  return (
    <div className="fixed inset-0 z-40 bg-black/30 flex justify-end" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={idTitulo} className="bg-white w-full sm:max-w-xl h-full overflow-y-auto shadow-2xl outline-none flex flex-col">
        <div className="sticky top-0 bg-white border-b border-gray-100 px-5 py-3 flex items-center gap-2 z-10">
          <span className="text-xs text-gray-600 flex-1 min-w-0 truncate">{p?.nombre}</span>
          {esCreador && <button onClick={() => setEditando(tarea.version)} className="inline-flex items-center gap-1 text-sm px-3 py-1.5 rounded-lg hover:bg-gray-100"><IconoEditar size={16} />Editar</button>}
          {esCreador && <button onClick={eliminar} className="inline-flex items-center gap-1 text-sm text-red-700 px-3 py-1.5 rounded-lg hover:bg-red-50" aria-label="Eliminar tarea"><IconoPapelera size={16} /></button>}
          <button onClick={onClose} aria-label="Cerrar panel" className="p-1.5 rounded-lg hover:bg-gray-100"><IconoCerrar /></button>
        </div>
        <div className="p-5 space-y-5">
          <div>
            <div className="flex flex-wrap gap-1.5 mb-2"><Etiqueta texto={textoPrioridad[t.prioridad]} clase={colorPrioridad[t.prioridad]} /><Etiqueta texto={ESTADOS.find((e) => e.valor === t.estado)!.etiqueta} clase="bg-gray-100 text-gray-800" /><BadgeVencimiento t={t} /></div>
            <h2 id={idTitulo} className="text-xl font-bold break-words">{t.titulo}</h2>
            <div className="flex flex-wrap items-center gap-1.5 mt-2"><ChipsEtiquetas c={c} t={t} />{esCreador && <button onClick={() => setEtiquetando(true)} className="inline-flex items-center gap-1 text-xs text-gray-600 hover:text-indigo-700 border border-dashed border-gray-300 rounded-full px-2 py-0.5"><IconoEtiqueta size={13} />{(t.etiquetasIds ?? []).length ? 'Cambiar etiquetas' : 'Añadir etiquetas'}</button>}</div>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-gray-600 inline-flex items-center gap-1.5"><IconoCarpeta size={15} />Proyecto</dt><dd><button className="text-indigo-700 hover:underline text-left" onClick={() => navegar(`proyectos/${t.proyectoId}`)}>{p?.nombre}</button></dd>
            <dt className="text-gray-600 inline-flex items-center gap-1.5"><IconoUsuario size={15} />Asignada a</dt><dd>{nombreDe(c, t.asignadoId)}</dd>
            <dt className="text-gray-600 inline-flex items-center gap-1.5"><IconoCalendario size={15} />Fecha límite</dt><dd>{t.fechaLimite ? <FechaLimite t={t} /> : 'Sin fecha'}</dd>
          </dl>
          <div><label htmlFor="panel-estado" className="text-sm font-medium">Estado</label>
            <select id="panel-estado" value={t.estado} disabled={!esAsignado} onChange={(e) => cambiarEstado(e.target.value as Estado)} className="mt-1 w-full border border-gray-200 rounded-xl px-3 py-2 text-sm disabled:bg-gray-50 disabled:text-gray-500">{ESTADOS.map((e) => <option key={e.valor} value={e.valor}>{e.etiqueta}</option>)}</select>
            {!esAsignado && <p className="text-xs text-gray-600 mt-1">Solo la persona asignada puede cambiar el estado.</p>}</div>
          <div><h3 className="text-sm font-semibold mb-1">Descripción</h3><p className="text-sm text-gray-700 whitespace-pre-wrap break-words">{t.descripcion || <span className="text-gray-500">Sin descripción.</span>}</p></div>
          <Checklist c={c} t={t} puedeEditar={esCreador || esAsignado} />
          <Adjuntos c={c} tareaId={t.id} esCreador={esCreador} onCambio={() => setCambios((n) => n + 1)} />
          <Comentarios c={c} tareaId={t.id} onCambio={() => setCambios((n) => n + 1)} />
          <HistorialTarea t={t} refresco={cambios} />
        </div>
      </div>
      {etiquetando && p && <SelectorEtiquetas c={c} t={t} proyecto={p} onClose={() => setEtiquetando(false)} />}
      {editando !== null && p && <FormTarea titulo="Editar tarea" accion="Guardar cambios" miembros={p.miembros} aviso={c.aviso} onClose={() => setEditando(null)} onGuardar={guardar}
        inicial={{ titulo: t.titulo, descripcion: t.descripcion, prioridad: t.prioridad, fechaLimite: t.fechaLimite || '', asignadoId: t.asignadoId }} />}
    </div>
  );
}

function useCarga<T>(cargar: () => Promise<T[]>, deps: unknown[]) {
  const [lista, setLista] = useState<T[] | null>(null); const [error, setError] = useState('');
  const recargar = useCallback(async () => { try { setLista(await cargar()); setError(''); } catch (err) { setError(mensajeError(err)); setLista([]); } }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { recargar(); }, [recargar]);
  return { lista, error, recargar };
}

function Comentarios({ c, tareaId, onCambio }: { c: Ctx; tareaId: string; onCambio?: () => void }) {
  const { lista, error, recargar } = useCarga<Comentario>(() => api.comentarios(tareaId), [tareaId]);
  const [texto, setTexto] = useState(''); const [enviando, setEnviando] = useState(false);
  async function enviar(e: FormEvent) {
    e.preventDefault(); const limpio = texto.trim(); if (!limpio || enviando) return;
    if (limpio.length > 2000) { c.aviso('El comentario admite como máximo 2000 caracteres', true); return; }
    setEnviando(true);
    try { await api.comentar(tareaId, limpio); setTexto(''); await recargar(); onCambio?.(); } catch (err) { c.aviso(mensajeError(err), true); } finally { setEnviando(false); }
  }
  async function eliminar(co: Comentario) {
    if (!(await c.confirmar({ titulo: 'Eliminar comentario', mensaje: 'El comentario se eliminará para todos.', accion: 'Eliminar' }))) return;
    try { await api.eliminarComentario(co.id); await recargar(); } catch (err) { c.aviso(mensajeError(err), true); }
  }
  return (
    <section aria-labelledby="titulo-comentarios">
      <h3 id="titulo-comentarios" className="text-sm font-semibold mb-2 inline-flex items-center gap-1.5"><IconoComentario size={16} />Comentarios {lista && <span className="text-gray-500 font-normal">({lista.length})</span>}</h3>
      {error && <p className="text-sm text-red-700 bg-red-50 p-2 rounded-lg mb-2">{error}</p>}
      {lista === null ? <p className="text-sm text-gray-500">Cargando comentarios…</p> : lista.length === 0 && !error ? <p className="text-sm text-gray-500 mb-2">Todavía no hay comentarios.</p> : (
        <ul className="space-y-3 mb-3">{lista.map((co) => (
          <li key={co.id} className="flex gap-2.5" data-testid="comentario"><Avatar nombre={co.autorNombre} size={28} />
            <div className="flex-1 min-w-0 bg-gray-50 rounded-xl px-3 py-2"><div className="flex items-center gap-2 text-xs"><span className="font-semibold text-gray-800">{co.autorNombre}</span><span className="text-gray-500">{fmtFechaHora(co.creadoEn)}</span>
              {co.autorId === c.yo.id && <button onClick={() => eliminar(co)} aria-label="Eliminar comentario" className="ml-auto text-gray-500 hover:text-red-700"><IconoPapelera size={14} /></button>}</div>
              <p className="text-sm whitespace-pre-wrap break-words mt-0.5">{co.texto}</p></div></li>))}</ul>)}
      <form onSubmit={enviar} className="flex flex-col gap-2">
        <label htmlFor="nuevo-comentario" className="sr-only">Escribe un comentario</label>
        <textarea id="nuevo-comentario" rows={2} placeholder="Escribe un comentario…" className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm" value={texto} onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) enviar(e); }} />
        <div className="flex justify-between items-center"><span className="text-xs text-gray-500">Ctrl + Enter para enviar</span><button className={`${boton} py-2`} disabled={enviando || !texto.trim()}>{enviando ? 'Enviando…' : 'Comentar'}</button></div>
      </form>
    </section>
  );
}

function Adjuntos({ c, tareaId, esCreador, onCambio }: { c: Ctx; tareaId: string; esCreador: boolean; onCambio?: () => void }) {
  const { lista, error, recargar } = useCarga<Adjunto>(() => api.adjuntos(tareaId), [tareaId]);
  const [subiendo, setSubiendo] = useState(false); const [arrastrando, setArrastrando] = useState(false);
  const [vista, setVista] = useState<{ url: string; nombre: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const montado = useRef(true);
  useEffect(() => { montado.current = true; return () => { montado.current = false; }; }, []);

  async function subir(archivos: FileList | File[]) {
    for (const a of Array.from(archivos)) {
      if (a.size > MAX_ADJUNTO) { c.aviso(`«${a.name}» supera 5 MB`, true); continue; }
      setSubiendo(true);
      try { await api.subirAdjunto(tareaId, a); c.aviso(`«${a.name}» adjuntado`); } catch (err) { c.aviso(mensajeError(err), true); } finally { setSubiendo(false); }
    }
    if (input.current) input.current.value = '';
    await recargar(); onCambio?.();
  }
  async function descargar(a: Adjunto, ver = false) {
    try {
      const blob = await api.contenidoAdjunto(a.id);
      if (!montado.current) return;   // el panel se cerró durante la descarga: no se crea ninguna URL
      const url = URL.createObjectURL(blob);
      if (ver) { setVista({ url, nombre: a.nombre }); return; }
      const enlace = document.createElement('a'); enlace.href = url; enlace.download = a.nombre; document.body.appendChild(enlace); enlace.click(); enlace.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) { c.aviso(mensajeError(err), true); }
  }
  async function eliminar(a: Adjunto) {
    if (!(await c.confirmar({ titulo: 'Eliminar adjunto', mensaje: <>Se eliminará «{a.nombre}». Esta acción no se puede deshacer.</>, accion: 'Eliminar' }))) return;
    try { await api.eliminarAdjunto(a.id); await recargar(); onCambio?.(); c.aviso('Adjunto eliminado'); } catch (err) { c.aviso(mensajeError(err), true); }
  }
  const soltar = (e: DragEvent) => { e.preventDefault(); setArrastrando(false); if (e.dataTransfer.files.length) subir(e.dataTransfer.files); };
  return (
    <section aria-labelledby="titulo-adjuntos">
      <h3 id="titulo-adjuntos" className="text-sm font-semibold mb-2 inline-flex items-center gap-1.5"><IconoClip size={16} />Adjuntos {lista && <span className="text-gray-500 font-normal">({lista.length})</span>}</h3>
      {error && <p className="text-sm text-red-700 bg-red-50 p-2 rounded-lg mb-2">{error}</p>}
      {lista && lista.length > 0 && (
        <ul className="divide-y divide-gray-100 border border-gray-100 rounded-xl mb-3">{lista.map((a) => {
          const imagen = a.tipo.startsWith('image/'), puedeBorrar = esCreador || a.subidoPorId === c.yo.id;
          return (
            <li key={a.id} className="flex items-center gap-3 px-3 py-2" data-testid="adjunto"><span className="text-indigo-600"><IconoArchivo /></span>
              <div className="flex-1 min-w-0"><p className="text-sm font-medium truncate" title={a.nombre}>{a.nombre}</p><p className="text-xs text-gray-600">{fmtTamano(a.tamano)} · {a.subidoPorNombre} · {fmtFechaHora(a.creadoEn)}</p></div>
              {imagen && <button onClick={() => descargar(a, true)} className="text-xs text-indigo-700 hover:underline px-1">Ver</button>}
              <button onClick={() => descargar(a)} aria-label={`Descargar ${a.nombre}`} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-700"><IconoDescargar size={16} /></button>
              {puedeBorrar && <button onClick={() => eliminar(a)} aria-label={`Eliminar ${a.nombre}`} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-600 hover:text-red-700"><IconoPapelera size={16} /></button>}
            </li>);
        })}</ul>)}
      <div onDragOver={(e) => { e.preventDefault(); setArrastrando(true); }} onDragLeave={() => setArrastrando(false)} onDrop={soltar}
        className={`border-2 border-dashed rounded-xl p-4 text-center text-sm transition ${arrastrando ? 'border-indigo-500 bg-indigo-50' : 'border-gray-300'}`}>
        <p className="text-gray-700">{subiendo ? 'Subiendo…' : 'Arrastra archivos aquí o'}</p>
        <label className={`${botonSecundario} mt-2 cursor-pointer py-1.5 text-sm`}>Elegir archivo<input ref={input} type="file" multiple accept={EXTENSIONES_ADJUNTO} className="sr-only" aria-label="Adjuntar archivo" disabled={subiendo} onChange={(e) => e.target.files && subir(e.target.files)} /></label>
        <p className="text-xs text-gray-500 mt-2">Imágenes, PDF, Office (docx, xlsx, pptx) o texto · máximo 5 MB</p>
      </div>
      {vista && <VistaPrevia url={vista.url} nombre={vista.nombre} onClose={() => setVista(null)} />}
    </section>
  );
}

/** Vista previa de una imagen: atrapa el foco, cierra con Escape, devuelve el foco a «Ver» y libera la URL al cerrarse. */
function VistaPrevia({ url, nombre, onClose }: { url: string; nombre: string; onClose: () => void }) {
  const ref = useFocoAtrapado(onClose);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <div ref={ref} tabIndex={-1} className="fixed inset-0 z-[70] bg-black/80 flex flex-col items-center justify-center p-4 outline-none" role="dialog" aria-modal="true" aria-label={`Vista previa de ${nombre}`} onClick={onClose}>
      <button data-autofocus onClick={onClose} className="self-end text-white p-2" aria-label="Cerrar vista previa"><IconoCerrar size={24} /></button>
      <img src={url} alt={nombre} className="max-h-[85vh] max-w-full rounded-lg bg-white" />
    </div>);
}
