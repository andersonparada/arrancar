/** Lo que mide una caja que se desliza de lado. */
export interface MedidasDeDesplazamiento {
  scrollLeft: number;
  clientWidth: number;
  scrollWidth: number;
}

/** Hay columnas escondidas a la derecha (con un píxel de holgura por los redondeos del navegador). */
export const quedaPorVerALaDerecha = ({ scrollLeft, clientWidth, scrollWidth }: MedidasDeDesplazamiento): boolean =>
  scrollWidth - clientWidth - scrollLeft > 1;
