import { ReactNode, useEffect, useId, useRef } from 'react';
import { IconoCerrar } from './icons';

export const Logo = ({ size = 40 }: { size?: number }) => (
  <div style={{ width: size, height: size }} className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shrink-0">
    <svg style={{ width: size * 0.6, height: size * 0.6 }} fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>
  </div>
);
export const iniciales = (n: string) => n.split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
export const Avatar = ({ nombre, size = 32 }: { nombre: string; size?: number }) => (
  <div style={{ width: size, height: size, fontSize: size * 0.4 }} className="rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-white font-semibold flex items-center justify-center shrink-0" aria-hidden="true">{iniciales(nombre)}</div>
);

const ENFOCABLES = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Atrapa el foco dentro del contenedor, cierra con Escape y devuelve el foco al elemento que lo abrió. */
export function useFocoAtrapado(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const cerrar = useRef(onClose); cerrar.current = onClose;
  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    const nodo = ref.current;
    const primero = nodo?.querySelector<HTMLElement>('[data-autofocus]') ?? nodo?.querySelector<HTMLElement>(ENFOCABLES);
    (primero ?? nodo)?.focus();
    function tecla(e: KeyboardEvent) {
      // Un diálogo anidado (p. ej. el formulario dentro del panel) gestiona sus propias teclas.
      // Si el foco se perdió (quedó en <body>, p. ej. porque el botón pulsado se desactivó), responde el diálogo superior.
      const destino = e.target as HTMLElement;
      const dialogos = document.querySelectorAll('[role="dialog"],[role="alertdialog"]');
      const suyo = destino === document.body ? dialogos[dialogos.length - 1] === nodo : destino.closest?.('[role="dialog"],[role="alertdialog"]') === nodo;
      if (!suyo) return;
      if (e.key === 'Escape') { e.stopPropagation(); cerrar.current(); return; }
      if (e.key !== 'Tab' || !nodo) return;
      const lista = Array.from(nodo.querySelectorAll<HTMLElement>(ENFOCABLES)).filter((x) => x.offsetParent !== null);
      if (lista.length === 0) { e.preventDefault(); return; }
      if (!nodo.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? lista[lista.length - 1] : lista[0]).focus(); return; }
      const [a, z] = [lista[0], lista[lista.length - 1]];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('keydown', tecla); if (previo && document.contains(previo)) previo.focus(); };
  }, []);
  return ref;
}

export function Modal({ titulo, onClose, children, ancho = 'max-w-md' }: { titulo: string; onClose: () => void; children: ReactNode; ancho?: string }) {
  const ref = useFocoAtrapado(onClose); const id = useId();
  return (
    <div className="fixed inset-0 bg-black/40 flex items-end sm:items-center justify-center z-50 sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} className={`bg-white rounded-t-2xl sm:rounded-2xl p-6 w-full ${ancho} shadow-xl max-h-[92vh] overflow-y-auto outline-none`}>
        <div className="flex items-center justify-between mb-4 gap-3"><h3 id={id} className="text-lg font-bold">{titulo}</h3><button type="button" onClick={onClose} aria-label="Cerrar" className="text-gray-500 hover:text-gray-800 p-1 rounded-lg hover:bg-gray-100"><IconoCerrar /></button></div>
        {children}
      </div>
    </div>
  );
}

/** Diálogo de confirmación accesible (alertdialog). El foco inicial queda en «Cancelar», la opción segura. */
export function Confirmar({ titulo, mensaje, accion, peligro = true, onAceptar, onCancelar }: { titulo: string; mensaje: ReactNode; accion: string; peligro?: boolean; onAceptar: () => void; onCancelar: () => void }) {
  const ref = useFocoAtrapado(onCancelar); const id = useId(); const desc = useId();
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[60] p-4">
      <div ref={ref} tabIndex={-1} role="alertdialog" aria-modal="true" aria-labelledby={id} aria-describedby={desc} className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl outline-none">
        <h3 id={id} className="text-lg font-bold">{titulo}</h3>
        <div id={desc} className="text-sm text-gray-600 mt-2">{mensaje}</div>
        <div className="flex justify-end gap-2 mt-6">
          <button type="button" data-autofocus onClick={onCancelar} className={botonSecundario}>Cancelar</button>
          <button type="button" onClick={onAceptar} className={peligro ? botonPeligro : boton}>{accion}</button>
        </div>
      </div>
    </div>
  );
}

export const Vacio = ({ icono, titulo, texto, children }: { icono: ReactNode; titulo: string; texto?: string; children?: ReactNode }) => (
  <div className="text-center py-10 px-4 text-gray-500"><div className="mx-auto w-12 h-12 rounded-full bg-indigo-50 text-indigo-500 flex items-center justify-center mb-3">{icono}</div><p className="font-medium text-gray-700">{titulo}</p>{texto && <p className="text-sm mt-1">{texto}</p>}{children && <div className="mt-4">{children}</div>}</div>
);
export const Esqueleto = ({ className = '' }: { className?: string }) => <div className={`animate-pulse bg-gray-200 rounded-xl ${className}`} aria-hidden="true" />;

export const campo = 'w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none bg-white';
export const campoChico = 'px-3 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none bg-white text-sm';
export const boton = 'inline-flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-5 py-2.5 rounded-xl font-semibold hover:shadow-lg transition disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600';
export const botonSecundario = 'inline-flex items-center justify-center gap-2 bg-white border border-gray-300 text-gray-800 px-4 py-2.5 rounded-xl font-medium hover:bg-gray-50 transition disabled:opacity-60';
export const botonPeligro = 'inline-flex items-center justify-center gap-2 bg-red-600 text-white px-4 py-2.5 rounded-xl font-semibold hover:bg-red-700 transition disabled:opacity-60';
export const tarjeta = 'bg-white rounded-2xl shadow-sm border border-gray-100';
export const Etiqueta = ({ texto, clase }: { texto: string; clase: string }) => <span className={`text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${clase}`}>{texto}</span>;
export const colorPrioridad = { ALTA: 'bg-red-100 text-red-800', MEDIA: 'bg-amber-100 text-amber-900', BAJA: 'bg-green-100 text-green-800' } as const;
export const textoPrioridad = { ALTA: 'Alta', MEDIA: 'Media', BAJA: 'Baja' } as const;
export const fmt = (f: string) => (f ? new Date(f + 'T00:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '-');
export const fmtFechaHora = (ms: number) => new Date(ms).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const fmtTamano = (b: number) => (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(1)} MB`);
