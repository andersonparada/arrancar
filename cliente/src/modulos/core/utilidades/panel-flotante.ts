/** Las cuentas del panel flotante de un selector, sin Vue ni navegador. */

/** Alto máximo de la lista (`max-h-72`). */
const ALTO_DEL_PANEL = 288;
const SEPARACION = 4;
const MARGEN = 8;

/**
 * La capa de la lista: se teletransporta a `body`, así que debe quedar por encima de cualquier ventana apilada (la más
 * alta usa 70).
 */
export const CAPA_DE_LA_LISTA = 80;

export interface EstiloFlotante {
  position: 'fixed';
  left: string;
  width: string;
  maxHeight: string;
  top?: string;
  bottom?: string;
}

interface Ancla {
  top: number;
  bottom: number;
  left: number;
  width: number;
}

/**
 * Debajo del campo si cabe; si no, arriba cuando hay más sitio. El alto se recorta a lo que se ve, para que ninguna
 * opción quede fuera de la pantalla.
 */
export function estiloDelPanel({ top, bottom, left, width }: Ancla, altoDeLaVentana: number): EstiloFlotante {
  const debajo = altoDeLaVentana - bottom - SEPARACION - MARGEN;
  const arriba = top - SEPARACION - MARGEN;
  const haciaArriba = debajo < ALTO_DEL_PANEL && arriba > debajo;
  const alto = Math.max(0, Math.min(ALTO_DEL_PANEL, haciaArriba ? arriba : debajo));
  return {
    position: 'fixed',
    left: `${left}px`,
    width: `${width}px`,
    maxHeight: `${alto}px`,
    ...(haciaArriba ? { bottom: `${altoDeLaVentana - top + SEPARACION}px` } : { top: `${bottom + SEPARACION}px` }),
  };
}

type Tecla = Pick<KeyboardEvent, 'key' | 'preventDefault' | 'stopPropagation'>;

/**
 * Escape con una lista abierta cierra solo la lista: se atiende antes que la ventana que la contiene y no le llega.
 * @returns `true` si la tecla era Escape y ya quedó atendida.
 */
export function atajarEscape(evento: Tecla, cerrar: () => void): boolean {
  if (evento.key !== 'Escape') return false;
  evento.preventDefault();
  evento.stopPropagation();
  cerrar();
  return true;
}
