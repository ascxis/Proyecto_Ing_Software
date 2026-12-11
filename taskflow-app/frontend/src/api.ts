import type { Actividad, Adjunto, ChecklistItem, ColorEtiqueta, Comentario, Estado, Etiqueta, Notificacion, Prioridad, Proyecto, Tarea, Usuario } from './types';

export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }
let token: string | null = null;
try { token = localStorage.getItem('tf_token'); } catch { /* almacenamiento no disponible */ }
export const setToken = (t: string | null) => { token = t; try { t ? localStorage.setItem('tf_token', t) : localStorage.removeItem('tf_token'); } catch { /* ignorar */ } };
export const hasToken = () => !!token;
const auth = (): Record<string, string> => (token ? { Authorization: `Bearer ${token}` } : {});

async function leer<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || `Error ${res.status}`);
  return data as T;
}
async function req<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json', ...auth() }, body: body === undefined ? undefined : JSON.stringify(body) });
  return leer<T>(res);
}
const e = encodeURIComponent;

export interface Sesion { token: string; usuario: Usuario }
export interface TareaForm { titulo: string; descripcion: string; prioridad: Prioridad; fechaLimite: string; asignadoId: string | null }
export interface ProyectoForm { nombre: string; descripcion: string; fechaLimite: string }
export const api = {
  login: (correo: string, clave: string) => req<Sesion>('POST', '/api/auth/login', { correo, clave }),
  register: (nombre: string, correo: string, clave: string) => req<Sesion>('POST', '/api/auth/register', { nombre, correo, clave }),
  yo: () => req<Usuario>('GET', '/api/usuarios/me'),
  actualizarPerfil: (d: { nombre: string; cargo: string }) => req<Usuario>('PUT', '/api/usuarios/me', d),
  cambiarClave: (actual: string, nueva: string) => req<void>('PUT', '/api/usuarios/me/clave', { actual, nueva }),
  usuarios: () => req<Usuario[]>('GET', '/api/usuarios'),
  proyectos: () => req<Proyecto[]>('GET', '/api/proyectos'),
  crearProyecto: (d: ProyectoForm & { miembrosIds: string[] }) => req<Proyecto>('POST', '/api/proyectos', d),
  editarProyecto: (id: string, d: ProyectoForm) => req<Proyecto>('PUT', `/api/proyectos/${e(id)}`, d),
  eliminarProyecto: (id: string) => req<void>('DELETE', `/api/proyectos/${e(id)}`),
  agregarMiembro: (id: string, usuarioId: string) => req<Proyecto>('POST', `/api/proyectos/${e(id)}/miembros`, { usuarioId }),
  quitarMiembro: (id: string, usuarioId: string) => req<Proyecto>('DELETE', `/api/proyectos/${e(id)}/miembros/${e(usuarioId)}`),
  tareas: () => req<Tarea[]>('GET', '/api/tareas'),
  crearTarea: (pid: string, d: TareaForm) => req<Tarea>('POST', `/api/proyectos/${e(pid)}/tareas`, d),
  // asignadoId "" quita la asignación; fechaLimite "" quita la fecha (contrato del PUT). Se envía la versión leída: 409 si cambió.
  editarTarea: (id: string, d: TareaForm, version: number) => req<Tarea>('PUT', `/api/tareas/${e(id)}`, { ...d, asignadoId: d.asignadoId ?? '', version }),
  eliminarTarea: (id: string) => req<void>('DELETE', `/api/tareas/${e(id)}`),
  cambiarEstado: (id: string, estado: Estado, version: number) => req<Tarea>('PATCH', `/api/tareas/${e(id)}/estado`, { estado, version }),
  notificaciones: () => req<Notificacion[]>('GET', '/api/notificaciones'),
  leer: (id: string) => req<Notificacion>('POST', `/api/notificaciones/${e(id)}/leer`),
  leerTodas: () => req<void>('POST', '/api/notificaciones/leer-todas'),
  comentarios: (tid: string) => req<Comentario[]>('GET', `/api/tareas/${e(tid)}/comentarios`),
  comentar: (tid: string, texto: string) => req<Comentario>('POST', `/api/tareas/${e(tid)}/comentarios`, { texto }),
  eliminarComentario: (id: string) => req<void>('DELETE', `/api/comentarios/${e(id)}`),
  adjuntos: (tid: string) => req<Adjunto[]>('GET', `/api/tareas/${e(tid)}/adjuntos`),
  subirAdjunto: async (tid: string, archivo: File) => {
    const f = new FormData(); f.append('archivo', archivo);
    return leer<Adjunto>(await fetch(`/api/tareas/${e(tid)}/adjuntos`, { method: 'POST', headers: auth(), body: f }));
  },
  /** El contenido viaja con el token (no como enlace público): se descarga como Blob. */
  contenidoAdjunto: async (id: string) => {
    const res = await fetch(`/api/adjuntos/${e(id)}/contenido`, { headers: auth() });
    if (!res.ok) await leer(res);
    return res.blob();
  },
  eliminarAdjunto: (id: string) => req<void>('DELETE', `/api/adjuntos/${e(id)}`),
  checklist: (tid: string) => req<ChecklistItem[]>('GET', `/api/tareas/${e(tid)}/checklist`),
  agregarPaso: (tid: string, texto: string) => req<ChecklistItem>('POST', `/api/tareas/${e(tid)}/checklist`, { texto }),
  editarPaso: (id: string, d: { texto?: string; hecho?: boolean }) => req<ChecklistItem>('PUT', `/api/checklist/${e(id)}`, d),
  eliminarPaso: (id: string) => req<void>('DELETE', `/api/checklist/${e(id)}`),
  crearEtiqueta: (pid: string, d: { nombre: string; color: ColorEtiqueta }) => req<Etiqueta>('POST', `/api/proyectos/${e(pid)}/etiquetas`, d),
  editarEtiqueta: (id: string, d: { nombre: string; color: ColorEtiqueta }) => req<Etiqueta>('PUT', `/api/etiquetas/${e(id)}`, d),
  eliminarEtiqueta: (id: string) => req<void>('DELETE', `/api/etiquetas/${e(id)}`),
  etiquetarTarea: (tid: string, etiquetasIds: string[]) => req<Tarea>('PUT', `/api/tareas/${e(tid)}/etiquetas`, { etiquetasIds }),
  actividad: (limite = 30) => req<Actividad[]>('GET', `/api/actividad?limite=${limite}`),
  actividadProyecto: (pid: string, limite = 50) => req<Actividad[]>('GET', `/api/proyectos/${e(pid)}/actividad?limite=${limite}`),
  actividadTarea: (tid: string) => req<Actividad[]>('GET', `/api/tareas/${e(tid)}/actividad`),
};
