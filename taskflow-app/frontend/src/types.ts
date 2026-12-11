export type Estado = 'PENDIENTE' | 'EN_PROCESO' | 'COMPLETADA';
export type Prioridad = 'ALTA' | 'MEDIA' | 'BAJA';
export interface Usuario { id: string; nombre: string; correo: string; cargo: string }
export interface Miembro { usuarioId: string; nombre: string; rol: 'CREADOR' | 'MIEMBRO' }
export interface Proyecto { id: string; nombre: string; descripcion: string; fechaLimite: string; creadorId: string; miembros: Miembro[]; totalTareas: number; completadas: number; avance: number; etiquetas?: Etiqueta[] }
export interface Tarea {
  id: string; proyectoId: string; titulo: string; descripcion: string; prioridad: Prioridad; estado: Estado; asignadoId: string | null; fechaLimite: string; version: number;
  creadaEn?: number; completadaEn?: number | null; etiquetasIds?: string[]; checklistTotal?: number; checklistHechos?: number;
}
export interface Notificacion { id: string; mensaje: string; fecha: number; leida: boolean }
export interface Comentario { id: string; tareaId: string; autorId: string; autorNombre: string; texto: string; creadoEn: number }
export interface Adjunto { id: string; tareaId: string; nombre: string; tipo: string; tamano: number; subidoPorId: string; subidoPorNombre: string; creadoEn: number }
/** Paleta de estados validada (lightness, croma, daltonismo y contraste ≥ 3:1 sobre blanco): ámbar, azul, verde. */
export const ESTADOS: { valor: Estado; etiqueta: string; punto: string; hex: string }[] = [
  { valor: 'PENDIENTE', etiqueta: 'Pendiente', punto: 'bg-amber-600', hex: '#d97706' },
  { valor: 'EN_PROCESO', etiqueta: 'En progreso', punto: 'bg-blue-600', hex: '#2563eb' },
  { valor: 'COMPLETADA', etiqueta: 'Completado', punto: 'bg-green-600', hex: '#16a34a' },
];
export const PRIORIDADES: Prioridad[] = ['ALTA', 'MEDIA', 'BAJA'];
export const MAX_TITULO = 255;
export const MAX_ADJUNTO = 5 * 1024 * 1024;
export const EXTENSIONES_ADJUNTO = '.png,.jpg,.jpeg,.gif,.webp,.pdf,.docx,.xlsx,.pptx,.txt,.csv,.md';
export interface Etiqueta { id: string; proyectoId: string; nombre: string; color: ColorEtiqueta }
export interface ChecklistItem { id: string; tareaId: string; texto: string; hecho: boolean; orden: number }
export interface Actividad { id: string; proyectoId: string; tareaId: string | null; autorId: string; autorNombre: string; tipo: string; detalle: string; creadoEn: number }
export type ColorEtiqueta = 'gris' | 'rojo' | 'naranja' | 'amarillo' | 'verde' | 'azul' | 'indigo' | 'violeta' | 'rosa';
/** Clases de cada color de etiqueta: fondo claro + texto oscuro (contraste AA) y un punto del tono medio. */
export const COLORES_ETIQUETA: Record<ColorEtiqueta, { chip: string; punto: string; nombre: string }> = {
  gris: { chip: 'bg-gray-100 text-gray-800', punto: 'bg-gray-500', nombre: 'Gris' },
  rojo: { chip: 'bg-red-100 text-red-800', punto: 'bg-red-500', nombre: 'Rojo' },
  naranja: { chip: 'bg-orange-100 text-orange-900', punto: 'bg-orange-500', nombre: 'Naranja' },
  amarillo: { chip: 'bg-yellow-100 text-yellow-900', punto: 'bg-yellow-500', nombre: 'Amarillo' },
  verde: { chip: 'bg-green-100 text-green-800', punto: 'bg-green-500', nombre: 'Verde' },
  azul: { chip: 'bg-blue-100 text-blue-800', punto: 'bg-blue-500', nombre: 'Azul' },
  indigo: { chip: 'bg-indigo-100 text-indigo-800', punto: 'bg-indigo-500', nombre: 'Índigo' },
  violeta: { chip: 'bg-violet-100 text-violet-800', punto: 'bg-violet-500', nombre: 'Violeta' },
  rosa: { chip: 'bg-pink-100 text-pink-800', punto: 'bg-pink-500', nombre: 'Rosa' },
};
export const MAX_ETIQUETAS = 20;
export const MAX_PASOS = 50;
