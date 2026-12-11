import { useEffect, useState } from 'react';

/**
 * Rutas con hash (#/proyectos/3?tarea=7): funcionan en el sitio estático de Render y en el servidor simulado sin reglas
 * extra; recargar o usar «atrás» conserva la vista y los enlaces se pueden compartir.
 */
export interface Ruta { vista: string; id?: string; params: URLSearchParams }

export function leerRuta(hash = window.location.hash): Ruta {
  const [camino, consulta = ''] = hash.replace(/^#\/?/, '').split('?');
  const [vista = 'dashboard', id] = camino.split('/').filter(Boolean).map(decodeURIComponent);
  return { vista: vista || 'dashboard', id, params: new URLSearchParams(consulta) };
}

export function navegar(ruta: string, reemplazar = false) {
  const destino = '#/' + ruta.replace(/^#?\/?/, '');
  if (reemplazar) { history.replaceState(null, '', destino); window.dispatchEvent(new HashChangeEvent('hashchange')); }
  else window.location.hash = destino;
}

/** Cambia o quita un parámetro (p. ej. la tarea abierta en el panel) sin perder la vista actual. */
export function conParametro(nombre: string, valor: string | null) {
  const r = leerRuta(); const p = new URLSearchParams(r.params);
  if (valor === null) p.delete(nombre); else p.set(nombre, valor);
  const q = p.toString();
  return `${r.vista}${r.id ? '/' + encodeURIComponent(r.id) : ''}${q ? '?' + q : ''}`;
}

export function useRuta(): Ruta {
  const [ruta, setRuta] = useState(leerRuta);
  useEffect(() => { const f = () => setRuta(leerRuta()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  return ruta;
}
