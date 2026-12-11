import { FormEvent, useState } from 'react';
import { api } from '../api';
import { mensajeError, type Ctx } from '../contexto';
import { IconoCalendario, IconoCarpeta, IconoMas } from '../icons';
import { navegar } from '../ruta';
import { boton, campo, Esqueleto, fmt, Modal, tarjeta, Vacio } from '../ui';

export function Proyectos({ c }: { c: Ctx }) {
  const [abierto, setAbierto] = useState(false);
  const [f, setF] = useState({ nombre: '', descripcion: '', fechaLimite: '', miembrosIds: [] as string[] });
  const [enviando, setEnviando] = useState(false);
  async function crear(e: FormEvent) {
    e.preventDefault(); if (enviando) return; setEnviando(true);
    try { const p = await api.crearProyecto(f); setAbierto(false); setF({ nombre: '', descripcion: '', fechaLimite: '', miembrosIds: [] }); await c.recargar(); c.aviso('Proyecto creado'); navegar(`proyectos/${p.id}`); }
    catch (err) { c.aviso(mensajeError(err), true); }
    finally { setEnviando(false); }
  }
  return (
    <div>
      <div className="flex justify-between items-center mb-5 gap-3"><h3 className="font-bold text-lg">Mis proyectos</h3><button className={boton} onClick={() => setAbierto(true)}><IconoMas />Nuevo proyecto</button></div>
      {!c.cargado ? <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">{[0, 1, 2].map((i) => <Esqueleto key={i} className="h-40" />)}</div> : c.proyectos.length === 0 ? (
        <div className={tarjeta}><Vacio icono={<IconoCarpeta />} titulo="Aún no tienes proyectos" texto="Un proyecto agrupa tareas y personas."><button className={boton} onClick={() => setAbierto(true)}><IconoMas />Crear el primero</button></Vacio></div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {c.proyectos.map((p) => (
            <button key={p.id} onClick={() => navegar(`proyectos/${p.id}`)} className={`${tarjeta} text-left p-5 hover:shadow-md transition`} data-testid="tarjeta-proyecto">
              <div className="flex items-center gap-3 mb-2"><div className="w-10 h-10 rounded-xl bg-indigo-500 text-white font-bold flex items-center justify-center" aria-hidden="true">{p.nombre[0]}</div><div className="min-w-0"><div className="font-semibold truncate">{p.nombre}</div><div className="text-xs text-gray-600 flex items-center gap-1"><IconoCalendario size={13} />{fmt(p.fechaLimite)}</div></div></div>
              <p className="text-sm text-gray-600 line-clamp-2 mb-3 min-h-[2.5rem]">{p.descripcion}</p>
              <div className="flex justify-between text-xs text-gray-600 mb-1"><span>{p.completadas}/{p.totalTareas} tareas · {p.miembros.length} personas</span><span>{p.avance}%</span></div>
              <div className="h-2 bg-gray-100 rounded-full"><div className="h-2 rounded-full bg-gradient-to-r from-indigo-500 to-purple-600" style={{ width: `${p.avance}%` }} /></div>
            </button>
          ))}
        </div>)}
      {abierto && (
        <Modal titulo="Nuevo proyecto" onClose={() => setAbierto(false)}>
          <form onSubmit={crear} className="space-y-3">
            <div><label htmlFor="pn" className="text-sm font-medium">Nombre</label><input id="pn" className={campo} value={f.nombre} maxLength={255} onChange={(e) => setF({ ...f, nombre: e.target.value })} required /></div>
            <div><label htmlFor="pd" className="text-sm font-medium">Descripción</label><textarea id="pd" rows={3} maxLength={1000} className={campo} value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></div>
            <div><label htmlFor="pf" className="text-sm font-medium">Fecha límite</label><input id="pf" type="date" className={campo} value={f.fechaLimite} onChange={(e) => setF({ ...f, fechaLimite: e.target.value })} /></div>
            <fieldset><legend className="text-sm font-medium mb-1">Miembros</legend>
              <div className="max-h-40 overflow-y-auto border border-gray-100 rounded-xl p-2">
                {c.usuarios.filter((u) => u.id !== c.yo.id).map((u) => (
                  <label key={u.id} className="flex items-center gap-2 text-sm py-1"><input type="checkbox" checked={f.miembrosIds.includes(u.id)} onChange={(e) => setF({ ...f, miembrosIds: e.target.checked ? [...f.miembrosIds, u.id] : f.miembrosIds.filter((x) => x !== u.id) })} />{u.nombre}<span className="text-gray-500 text-xs">{u.cargo}</span></label>
                ))}
              </div>
            </fieldset>
            <button className={`${boton} w-full`} disabled={enviando}>{enviando ? 'Creando…' : 'Crear proyecto'}</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
