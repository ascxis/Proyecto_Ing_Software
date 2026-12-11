import { nombreDe, proyectoDe, type Ctx } from './contexto';
import { ESTADOS, type Tarea } from './types';

/**
 * Exporta tareas a CSV para Excel en español: separador «;», BOM UTF-8 y comillas dobles.
 * Las celdas que empiezan por = + - @ (o tabulador / retorno) llevan un apóstrofo delante para que la hoja de cálculo
 * no las ejecute como fórmula (inyección CSV).
 */
export function celdaCsv(v: string | number | null | undefined): string {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const fecha = (ms?: number | null) => (ms ? new Date(ms).toISOString().slice(0, 10) : '');

export function tareasACsv(c: Ctx, tareas: Tarea[]): string {
  const cab = ['Proyecto', 'Título', 'Estado', 'Prioridad', 'Asignado a', 'Fecha límite', 'Etiquetas', 'Pasos hechos', 'Pasos totales', 'Creada', 'Completada'];
  const filas = tareas.map((t) => {
    const p = proyectoDe(c, t.proyectoId);
    const etiquetas = (t.etiquetasIds ?? []).map((id) => p?.etiquetas?.find((e) => e.id === id)?.nombre).filter(Boolean).join(', ');
    return [p?.nombre ?? '', t.titulo, ESTADOS.find((e) => e.valor === t.estado)!.etiqueta, t.prioridad, t.asignadoId ? nombreDe(c, t.asignadoId) : 'Sin asignar',
      t.fechaLimite, etiquetas, t.checklistHechos ?? 0, t.checklistTotal ?? 0, fecha(t.creadaEn), fecha(t.completadaEn)];
  });
  return '﻿' + [cab, ...filas].map((f) => f.map(celdaCsv).join(';')).join('\r\n');
}

export function descargarTexto(nombre: string, contenido: string, tipo = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = document.createElement('a'); a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
