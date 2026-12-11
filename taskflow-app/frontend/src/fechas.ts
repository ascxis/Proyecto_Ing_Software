import type { Tarea } from './types';

const DIA = 864e5;
/** Medianoche local de hoy (las fechas límite son fechas sin hora: «vence el día X» incluye todo ese día). */
export const hoyInicio = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const diasHasta = (fecha: string) => Math.round((new Date(fecha + 'T00:00:00').getTime() - hoyInicio()) / DIA);

export type Vencimiento = { tipo: 'vencida' | 'hoy' | 'pronto'; dias: number; texto: string; clase: string } | null;

/** Una tarea completada o sin fecha nunca está vencida. «Pronto» = en los próximos 3 días. */
export function vencimiento(t: Pick<Tarea, 'fechaLimite' | 'estado'>): Vencimiento {
  if (!t.fechaLimite || t.estado === 'COMPLETADA') return null;
  const d = diasHasta(t.fechaLimite);
  if (d < 0) return { tipo: 'vencida', dias: d, texto: d === -1 ? 'Venció ayer' : `Vencida hace ${-d} días`, clase: 'bg-red-100 text-red-800' };
  if (d === 0) return { tipo: 'hoy', dias: 0, texto: 'Vence hoy', clase: 'bg-orange-100 text-orange-900' };
  if (d <= 3) return { tipo: 'pronto', dias: d, texto: d === 1 ? 'Vence mañana' : `Vence en ${d} días`, clase: 'bg-amber-100 text-amber-900' };
  return null;
}
