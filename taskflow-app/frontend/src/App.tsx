import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, hasToken, setToken } from './api';
import type { Ctx, PedidoConfirmacion } from './contexto';
import { IconoCalendario, IconoCampana, IconoCarpeta, IconoCheck, IconoCronograma, IconoEquipo, IconoInicio, IconoLista, IconoMasOpciones, IconoReportes, IconoSalir } from './icons';
import { Login } from './Login';
import { conParametro, navegar, useRuta } from './ruta';
import type { Notificacion, Proyecto, Tarea, Usuario } from './types';
import { Avatar, boton, botonSecundario, Confirmar, fmtFechaHora, Logo } from './ui';
import { Calendario } from './vistas/Calendario';
import { Dashboard } from './vistas/Dashboard';
import { Detalle } from './vistas/Detalle';
import { Cronograma, Equipo, Tareas } from './vistas/Listas';
import { Perfil } from './vistas/Perfil';
import { Proyectos } from './vistas/Proyectos';
import { Reportes } from './vistas/Reportes';
import { TareaPanel } from './vistas/TareaPanel';

const MENU = [
  { id: 'dashboard', nombre: 'Dashboard', corto: 'Inicio', desc: 'Resumen general de tu actividad', Icono: IconoInicio },
  { id: 'proyectos', nombre: 'Proyectos', corto: 'Proyectos', desc: 'Gestiona tus proyectos', Icono: IconoCarpeta },
  { id: 'tareas', nombre: 'Tareas', corto: 'Tareas', desc: 'Todas tus tareas', Icono: IconoLista },
  { id: 'calendario', nombre: 'Calendario', corto: 'Calendario', desc: 'Tareas por fecha límite, mes a mes', Icono: IconoCalendario },
  { id: 'cronograma', nombre: 'Cronograma', corto: 'Cronograma', desc: 'Línea de tiempo de tareas y proyectos', Icono: IconoCronograma },
  { id: 'reportes', nombre: 'Reportes', corto: 'Reportes', desc: 'Avance, carga de trabajo y vencimientos', Icono: IconoReportes },
  { id: 'equipo', nombre: 'Equipo', corto: 'Equipo', desc: 'Personas de la plataforma', Icono: IconoEquipo },
] as const;
const VISTAS = ['dashboard', 'proyectos', 'tareas', 'calendario', 'cronograma', 'reportes', 'equipo', 'perfil'];
// En el celular caben cuatro accesos directos; el resto va en «Más».
const MOVIL = ['dashboard', 'proyectos', 'tareas', 'calendario'];

type Fase = 'iniciando' | 'conectando' | 'login' | 'lista';

export function App() {
  const [fase, setFase] = useState<Fase>(hasToken() ? 'iniciando' : 'login');
  const [intentos, setIntentos] = useState(0);
  const [yo, setYo] = useState<Usuario | null>(null);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]); const [proyectos, setProyectos] = useState<Proyecto[]>([]); const [tareas, setTareas] = useState<Tarea[]>([]);
  const [cargado, setCargado] = useState(false); const [falloCarga, setFalloCarga] = useState(false);
  const [notifs, setNotifs] = useState<Notificacion[]>([]); const [verNotifs, setVerNotifs] = useState(false); const [verMas, setVerMas] = useState(false);
  const [toast, setToast] = useState<{ m: string; error: boolean } | null>(null);
  const [pedido, setPedido] = useState<(PedidoConfirmacion & { resolver: (ok: boolean) => void }) | null>(null);
  const ruta = useRuta();
  const temporizador = useRef<number>();
  const sesion = useRef(0);   // cambia al cerrar sesión: las respuestas de la sesión anterior se descartan

  const salir = useCallback(() => {
    sesion.current++; setToken(null); setYo(null); setCargado(false); setFalloCarga(false);
    setUsuarios([]); setProyectos([]); setTareas([]); setNotifs([]); setVerNotifs(false); setFase('login'); navegar('', true);
  }, []);
  const aviso = useCallback((m: string, error = false) => { setToast({ m, error }); window.clearTimeout(temporizador.current); temporizador.current = window.setTimeout(() => setToast(null), error ? 6000 : 3500); }, []);
  const confirmar = useCallback((p: PedidoConfirmacion) => new Promise<boolean>((resolver) => setPedido({ ...p, resolver })), []);
  const cargarNotifs = useCallback(async () => {
    const s = sesion.current;
    try { const n = await api.notificaciones(); if (s === sesion.current) setNotifs(n); } catch { /* no es crítico */ }
  }, []);
  const recargar = useCallback(async () => {
    const s = sesion.current;
    cargarNotifs();   // aparte: si fallan los avisos, el resto de los datos se muestra igual
    try {
      const [u, p, t] = await Promise.all([api.usuarios(), api.proyectos(), api.tareas()]);
      if (s !== sesion.current) return;
      setUsuarios(u); setProyectos(p); setTareas(t); setCargado(true); setFalloCarga(false);
    } catch (err) {
      if (s !== sesion.current) return;
      if (err instanceof ApiError && err.status === 401) { salir(); aviso('Tu sesión expiró. Inicia sesión de nuevo.', true); return; }
      setFalloCarga(true);
      aviso('No se pudieron cargar los datos. Si el servidor estaba dormido, inténtalo en unos segundos.', true);
    }
  }, [aviso, salir, cargarNotifs]);

  // Restaurar la sesión: un 401 la cierra; cualquier otro fallo (API dormida, red) conserva el token y reintenta.
  const restaurar = useCallback(async () => {
    try { const u = await api.yo(); setYo(u); setFase('lista'); }
    catch (err) {
      if (err instanceof ApiError && err.status === 401) { setToken(null); setFase('login'); return; }
      setFase('conectando'); setIntentos((n) => n + 1);
    }
  }, []);
  useEffect(() => { if (fase === 'iniciando') restaurar(); }, [fase, restaurar]);
  useEffect(() => {
    if (fase !== 'conectando' || intentos >= 24) return;
    const id = window.setTimeout(restaurar, 5000); return () => window.clearTimeout(id);
  }, [fase, intentos, restaurar]);
  useEffect(() => { if (fase === 'lista') recargar(); }, [fase, recargar]);
  // Notificaciones frescas al volver a la pestaña (sin refresco periódico: mantendría despierta la API gratuita).
  useEffect(() => {
    if (fase !== 'lista') return;
    const f = () => { if (document.visibilityState === 'visible') cargarNotifs(); };
    document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f);
  }, [fase, cargarNotifs]);
  useEffect(() => { setVerNotifs(false); setVerMas(false); }, [ruta.vista, ruta.id]);

  if (fase === 'iniciando') return <div className="min-h-screen flex items-center justify-center text-gray-600" role="status">Cargando…</div>;
  if (fase === 'conectando') return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 max-w-md text-center" role="status" aria-live="polite">
        <div className="mx-auto mb-4 w-fit"><Logo size={48} /></div>
        <h1 className="font-bold text-lg">Conectando con el servidor…</h1>
        <p className="text-sm text-gray-600 mt-2">{intentos >= 24 ? 'El servidor no responde. Revisa tu conexión e inténtalo de nuevo.' : 'El servidor gratuito se duerme tras 15 minutos sin uso y tarda hasta un minuto en despertar. Tu sesión se conserva; reintentamos automáticamente.'}</p>
        <div className="flex justify-center gap-2 mt-5"><button className={boton} onClick={restaurar}>Reintentar ahora</button><button className={botonSecundario} onClick={salir}>Cerrar sesión</button></div>
      </div>
    </div>);
  if (fase === 'login' || !yo) return <Login onLogin={(u) => { setYo(u); setCargado(false); setFase('lista'); }} />;

  const abrirTarea = (id: string) => navegar(conParametro('tarea', id));
  const ctx: Ctx = { yo, setYo, usuarios, proyectos, tareas, cargado, falloCarga, recargar, aviso, confirmar, abrirTarea };
  const vista = VISTAS.includes(ruta.vista) ? ruta.vista : 'dashboard';
  const enDetalle = vista === 'proyectos' && !!ruta.id;
  const actual = enDetalle ? { nombre: 'Detalle del Proyecto', desc: 'Tablero Kanban de tareas' } : vista === 'perfil' ? { nombre: 'Mi perfil', desc: 'Tus datos y tu contraseña' } : MENU.find((m) => m.id === vista)!;
  const tareaAbierta = ruta.params.get('tarea');
  const sinLeer = notifs.filter((n) => !n.leida).length;
  const activo = (id: string) => vista === id;
  async function abrirNotifs() { const abrir = !verNotifs; setVerNotifs(abrir); if (abrir) await cargarNotifs(); }
  async function leerUna(n: Notificacion) { try { await api.leer(n.id); await cargarNotifs(); } catch { /* ignorar */ } }
  async function leerTodas() { try { await api.leerTodas(); await cargarNotifs(); } catch (err) { aviso((err as Error).message, true); } }

  return (
    <div className="min-h-screen flex">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[80] bg-white px-3 py-2 rounded-lg shadow">Saltar al contenido</a>
      <aside className="hidden md:flex w-64 bg-white border-r border-gray-200 flex-col fixed h-full z-20">
        <div className="p-6 border-b border-gray-100 flex items-center gap-3"><Logo /><div><h1 className="font-bold">TaskFlow</h1><p className="text-xs text-gray-600">Gestión de Tareas</p></div></div>
        <nav className="p-4 space-y-1 flex-1" aria-label="Principal">
          {MENU.map(({ id, nombre, Icono }) => (
            <button key={id} onClick={() => navegar(id)} aria-current={activo(id) ? 'page' : undefined} className={`w-full text-left px-4 py-3 rounded-xl transition flex items-center gap-3 ${activo(id) ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-gray-700 hover:bg-indigo-50'}`}><Icono />{nombre}</button>
          ))}
        </nav>
        <div className="p-4 border-t border-gray-100 flex items-center gap-2">
          <button onClick={() => navegar('perfil')} aria-label="Mi perfil" aria-current={activo('perfil') ? 'page' : undefined} className={`flex items-center gap-3 flex-1 min-w-0 text-left rounded-xl p-1.5 hover:bg-gray-50 ${activo('perfil') ? 'bg-indigo-50' : ''}`}><Avatar nombre={yo.nombre} size={38} /><div className="min-w-0"><div className="text-sm font-medium truncate">{yo.nombre}</div><div className="text-xs text-gray-600 truncate">{yo.correo}</div></div></button>
          <button onClick={salir} aria-label="Cerrar sesión" title="Cerrar sesión" className="text-gray-600 hover:text-red-700 p-2 rounded-lg hover:bg-red-50"><IconoSalir /></button>
        </div>
      </aside>
      <div className="flex-1 md:ml-64 min-w-0">
        <header className="bg-white border-b border-gray-200 px-4 md:px-8 py-3 md:py-4 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-2 min-w-0"><span className="md:hidden"><Logo size={34} /></span><div className="min-w-0"><h2 className="text-lg md:text-xl font-bold truncate">{actual.nombre}</h2><p className="text-xs md:text-sm text-gray-600 hidden sm:block">{actual.desc}</p></div></div>
          <div className="flex items-center gap-1">
            <div className="relative">
              <button onClick={abrirNotifs} aria-label="Notificaciones" aria-expanded={verNotifs} className="relative p-2 rounded-lg hover:bg-gray-100 text-gray-700"><IconoCampana size={20} />{sinLeer > 0 && <span data-testid="badge-notifs" className="absolute -top-0.5 -right-0.5 bg-red-600 text-white text-[10px] min-w-4 h-4 px-1 rounded-full flex items-center justify-center">{sinLeer}</span>}</button>
              {verNotifs && (
                <div className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-2rem))] bg-white rounded-xl shadow-xl border p-2 z-30" role="region" aria-label="Lista de notificaciones">
                  <div className="flex items-center justify-between px-2 py-1"><span className="text-sm font-semibold">Avisos</span>{sinLeer > 0 && <button onClick={leerTodas} className="text-xs text-indigo-700 hover:underline inline-flex items-center gap-1"><IconoCheck size={14} />Marcar todas como leídas</button>}</div>
                  {notifs.length === 0 && <p className="p-3 text-sm text-gray-600">No tienes notificaciones.</p>}
                  <div className="max-h-80 overflow-y-auto">{notifs.map((n) => <button key={n.id} onClick={() => leerUna(n)} className={`w-full text-left p-3 rounded-lg text-sm hover:bg-gray-50 flex gap-2 ${n.leida ? 'text-gray-500' : 'font-medium'}`}>{!n.leida && <span className="mt-1.5 w-2 h-2 rounded-full bg-indigo-600 shrink-0" aria-label="sin leer" />}<span className="flex-1">{n.mensaje}<span className="block text-xs font-normal text-gray-500 mt-0.5">{fmtFechaHora(n.fecha)}</span></span></button>)}</div>
                </div>)}
            </div>
            <button onClick={() => navegar('perfil')} aria-label="Mi perfil" className="md:hidden p-1 rounded-full"><Avatar nombre={yo.nombre} size={32} /></button>
          </div>
        </header>
        <main id="contenido" className="p-4 md:p-8 pb-24 md:pb-8" tabIndex={-1}>
          {falloCarga && !cargado && (
            <div className="mb-4 p-4 rounded-xl bg-red-50 text-red-800 text-sm flex flex-wrap items-center justify-between gap-3" role="alert">
              <span>No se pudieron cargar los datos. Si el servidor estaba dormido, puede tardar hasta un minuto en despertar.</span>
              <button onClick={() => { setFalloCarga(false); recargar(); }} className={botonSecundario}>Reintentar</button>
            </div>)}
          {vista === 'dashboard' && <Dashboard c={ctx} />}
          {vista === 'proyectos' && !enDetalle && <Proyectos c={ctx} />}
          {enDetalle && <Detalle c={ctx} id={ruta.id!} />}
          {vista === 'tareas' && <Tareas c={ctx} />}
          {vista === 'calendario' && <Calendario c={ctx} />}
          {vista === 'cronograma' && <Cronograma c={ctx} />}
          {vista === 'reportes' && <Reportes c={ctx} />}
          {vista === 'equipo' && <Equipo c={ctx} />}
          {vista === 'perfil' && <Perfil c={ctx} salir={salir} />}
        </main>
      </div>
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-gray-200 z-30 grid grid-cols-5 pb-[env(safe-area-inset-bottom)]" aria-label="Principal móvil">
        {MENU.filter((m) => MOVIL.includes(m.id)).map(({ id, nombre, corto, Icono }) => (
          <button key={id} onClick={() => navegar(id)} aria-label={nombre} aria-current={activo(id) ? 'page' : undefined} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${activo(id) ? 'text-indigo-700 font-semibold' : 'text-gray-600'}`}><Icono size={20} />{corto}</button>
        ))}
        <button onClick={() => setVerMas(!verMas)} aria-expanded={verMas} aria-controls="menu-mas" aria-label="Más secciones" className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${!MOVIL.includes(vista) && vista !== 'perfil' ? 'text-indigo-700 font-semibold' : 'text-gray-600'}`}><IconoMasOpciones size={20} />Más</button>
        {verMas && (
          <div id="menu-mas" className="absolute bottom-full right-2 mb-2 w-52 bg-white rounded-xl shadow-xl border p-1.5" role="region" aria-label="Más secciones">
            {MENU.filter((m) => !MOVIL.includes(m.id)).map(({ id, nombre, Icono }) => (
              <button key={id} onClick={() => navegar(id)} aria-current={activo(id) ? 'page' : undefined} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm ${activo(id) ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-gray-700 hover:bg-gray-50'}`}><Icono size={18} />{nombre}</button>
            ))}
          </div>)}
      </nav>
      {tareaAbierta && <TareaPanel key={tareaAbierta} c={ctx} id={tareaAbierta} onClose={() => navegar(conParametro('tarea', null))} />}
      {pedido && <Confirmar titulo={pedido.titulo} mensaje={pedido.mensaje} accion={pedido.accion} peligro={pedido.peligro} onAceptar={() => { pedido.resolver(true); setPedido(null); }} onCancelar={() => { pedido.resolver(false); setPedido(null); }} />}
      {toast && <div role="status" className={`fixed bottom-20 md:bottom-6 right-4 left-4 sm:left-auto sm:right-6 sm:max-w-sm px-4 py-3 rounded-xl text-white shadow-lg z-[90] ${toast.error ? 'bg-red-700' : 'bg-gray-900'}`}>{toast.m}</div>}
    </div>
  );
}
