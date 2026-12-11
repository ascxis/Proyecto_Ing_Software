import { FormEvent, useState } from 'react';
import { api } from '../api';
import { mensajeError, type Ctx } from '../contexto';
import { IconoSalir } from '../icons';
import { Avatar, boton, botonSecundario, campo, tarjeta } from '../ui';

export function Perfil({ c, salir }: { c: Ctx; salir: () => void }) {
  const [f, setF] = useState({ nombre: c.yo.nombre, cargo: c.yo.cargo });
  const [clave, setClave] = useState({ actual: '', nueva: '', repetir: '' });
  const [guardando, setGuardando] = useState(false); const [cambiando, setCambiando] = useState(false);
  const [errorClave, setErrorClave] = useState('');

  async function guardar(e: FormEvent) {
    e.preventDefault(); if (guardando) return; setGuardando(true);
    try { const u = await api.actualizarPerfil({ nombre: f.nombre.trim(), cargo: f.cargo.trim() }); c.setYo(u); await c.recargar(); c.aviso('Perfil actualizado'); }
    catch (err) { c.aviso(mensajeError(err), true); } finally { setGuardando(false); }
  }
  async function cambiarClave(e: FormEvent) {
    e.preventDefault(); if (cambiando) return; setErrorClave('');
    if (clave.nueva.length < 6) { setErrorClave('La nueva contraseña debe tener al menos 6 caracteres'); return; }
    if (clave.nueva !== clave.repetir) { setErrorClave('Las contraseñas nuevas no coinciden'); return; }
    setCambiando(true);
    try { await api.cambiarClave(clave.actual, clave.nueva); setClave({ actual: '', nueva: '', repetir: '' }); c.aviso('Contraseña cambiada'); }
    catch (err) { setErrorClave(mensajeError(err)); } finally { setCambiando(false); }
  }
  return (
    <div className="grid lg:grid-cols-2 gap-6 max-w-5xl">
      <section className={`${tarjeta} p-6`} aria-labelledby="datos">
        <div className="flex items-center gap-4 mb-5"><Avatar nombre={c.yo.nombre} size={56} /><div className="min-w-0"><h3 id="datos" className="font-bold text-lg truncate">{c.yo.nombre}</h3><p className="text-sm text-gray-600 truncate">{c.yo.correo}</p></div></div>
        <form onSubmit={guardar} className="space-y-3">
          <div><label htmlFor="pnom" className="text-sm font-medium">Nombre</label><input id="pnom" className={campo} maxLength={100} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} required /></div>
          <div><label htmlFor="pcar" className="text-sm font-medium">Cargo</label><input id="pcar" className={campo} maxLength={100} value={f.cargo} onChange={(e) => setF({ ...f, cargo: e.target.value })} placeholder="Ej.: Desarrollador" /></div>
          <p className="text-xs text-gray-600">El correo no se puede cambiar: identifica tu cuenta.</p>
          <button className={boton} disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar perfil'}</button>
        </form>
      </section>
      <section className={`${tarjeta} p-6`} aria-labelledby="seguridad">
        <h3 id="seguridad" className="font-bold text-lg mb-4">Cambiar contraseña</h3>
        <form onSubmit={cambiarClave} className="space-y-3">
          <div><label htmlFor="cact" className="text-sm font-medium">Contraseña actual</label><input id="cact" type="password" autoComplete="current-password" className={campo} value={clave.actual} onChange={(e) => setClave({ ...clave, actual: e.target.value })} required /></div>
          <div><label htmlFor="cnue" className="text-sm font-medium">Nueva contraseña</label><input id="cnue" type="password" autoComplete="new-password" className={campo} value={clave.nueva} onChange={(e) => setClave({ ...clave, nueva: e.target.value })} required aria-describedby="cnue-ayuda" /><p id="cnue-ayuda" className="text-xs text-gray-600 mt-1">Mínimo 6 caracteres.</p></div>
          <div><label htmlFor="crep" className="text-sm font-medium">Repite la nueva contraseña</label><input id="crep" type="password" autoComplete="new-password" className={campo} value={clave.repetir} onChange={(e) => setClave({ ...clave, repetir: e.target.value })} required /></div>
          {errorClave && <p role="alert" className="text-sm text-red-700 bg-red-50 p-3 rounded-lg">{errorClave}</p>}
          <button className={boton} disabled={cambiando}>{cambiando ? 'Cambiando…' : 'Cambiar contraseña'}</button>
        </form>
      </section>
      <button onClick={salir} className={`${botonSecundario} lg:hidden text-red-700`}><IconoSalir />Cerrar sesión</button>
    </div>
  );
}
