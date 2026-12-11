import type { ReactNode } from 'react';
import type { Proyecto, Tarea, Usuario } from './types';

export interface PedidoConfirmacion { titulo: string; mensaje: ReactNode; accion: string; peligro?: boolean }

/** Estado compartido por las vistas: datos cargados, sesión y acciones transversales (avisos, confirmación, panel de tarea). */
export interface Ctx {
  yo: Usuario; setYo: (u: Usuario) => void;
  usuarios: Usuario[]; proyectos: Proyecto[]; tareas: Tarea[]; cargado: boolean; falloCarga: boolean;
  recargar: () => Promise<void>;
  aviso: (m: string, error?: boolean) => void;
  confirmar: (p: PedidoConfirmacion) => Promise<boolean>;
  abrirTarea: (id: string) => void;
}

export const nombreDe = (c: Pick<Ctx, 'usuarios'>, id: string | null) => c.usuarios.find((u) => u.id === id)?.nombre ?? 'Sin asignar';
export const proyectoDe = (c: Pick<Ctx, 'proyectos'>, id: string) => c.proyectos.find((p) => p.id === id);
export const mensajeError = (err: unknown) => (err instanceof Error ? err.message : 'Ocurrió un error inesperado');
