// Íconos SVG propios (trazo de 24 px, estilo de línea), sin librerías externas. Decorativos por defecto (aria-hidden).
import type { ReactNode } from 'react';

type P = { size?: number; className?: string };
const base = (children: ReactNode) => ({ size = 18, className = '' }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`} aria-hidden="true" focusable="false">{children}</svg>
);

export const IconoInicio = base(<><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M10 21v-6h4v6" /></>);
export const IconoCarpeta = base(<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />);
export const IconoLista = base(<><path d="M9 6h12M9 12h12M9 18h12" /><path d="M4 6h.01M4 12h.01M4 18h.01" /></>);
export const IconoCronograma = base(<><path d="M3 5h18M3 12h18M3 19h18" /><rect x="5" y="3" width="7" height="4" rx="1" /><rect x="10" y="10" width="8" height="4" rx="1" /><rect x="7" y="17" width="6" height="4" rx="1" /></>);
export const IconoEquipo = base(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5" /></>);
export const IconoUsuario = base(<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>);
export const IconoCampana = base(<><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a2 2 0 0 0 3.4 0" /></>);
export const IconoSalir = base(<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></>);
export const IconoCalendario = base(<><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>);
export const IconoMas = base(<path d="M12 5v14M5 12h14" />);
export const IconoCerrar = base(<path d="M18 6 6 18M6 6l12 12" />);
export const IconoPapelera = base(<><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /></>);
export const IconoEditar = base(<><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></>);
export const IconoBuscar = base(<><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></>);
export const IconoVolver = base(<path d="m15 18-6-6 6-6" />);
export const IconoClip = base(<path d="m21.4 11-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.8-7.8" />);
export const IconoComentario = base(<path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z" />);
export const IconoDescargar = base(<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5M12 15V3" /></>);
export const IconoAlerta = base(<><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" /></>);
export const IconoReloj = base(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>);
export const IconoCheck = base(<path d="M20 6 9 17l-5-5" />);
export const IconoGrafico = base(<><path d="M3 3v18h18" /><path d="M7 15v3M12 10v8M17 6v12" /></>);
export const IconoArchivo = base(<><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></>);
export const IconoFiltro = base(<path d="M3 4h18l-7 8.5V19l-4 2v-8.5z" />);
export const IconoReportes = base(<><path d="M3 3v18h18" /><path d="M7 14l4-4 3 3 5-6" /></>);
export const IconoMasOpciones = base(<><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>);
export const IconoEtiqueta = base(<><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" /><path d="M7.5 7.5h.01" /></>);
export const IconoPasos = base(<><path d="M9 6h11M9 12h11M9 18h11" /><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17" /></>);
export const IconoActividad = base(<path d="M22 12h-4l-3 9L9 3l-3 9H2" />);
export const IconoSiguiente = base(<path d="m9 18 6-6-6-6" />);
