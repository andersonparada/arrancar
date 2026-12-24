/** Lo que mide una caja que se desliza de lado. */
export interface MedidasDeDesplazamiento {
  scrollLeft: number;
  clientWidth: number;
  scrollWidth: number;
}

/** Hay columnas escondidas a la derecha (con un píxel de holgura por los redondeos del navegador). */
export const quedaPorVerALaDerecha = ({ scrollLeft, clientWidth, scrollWidth }: MedidasDeDesplazamiento): boolean =>
  scrollWidth - clientWidth - scrollLeft > 1;

/** Dónde empieza una columna de la tabla y cuánto mide. */
export interface Tramo {
  inicio: number;
  ancho: number;
}

/**
 * La columna fija tapa todo desde `tapaDesde`: la columna que quede a medias debajo de ella se ve cortada. Devuelve cuál
 * ensanchar (la última que cabe entera) y a qué ancho, para que la siguiente empiece ya tapada del todo.
 */
export function columnaPorEnsanchar(
  columnas: readonly Tramo[],
  tapaDesde: number,
): { indice: number; ancho: number } | null {
  const indice = columnas.filter(({ inicio, ancho }) => inicio + ancho <= tapaDesde).length - 1;
  const columna = columnas[indice];
  if (!columna || indice === columnas.length - 1) return null;
  const falta = tapaDesde - (columna.inicio + columna.ancho);
  return falta >= 1 ? { indice, ancho: columna.ancho + falta } : null;
}

const fijarAncho = (celda: HTMLElement, ancho: string): void => {
  celda.style.width = celda.style.minWidth = ancho;
};

/** Devuelve a las columnas su ancho natural (para volver a medir y para imprimir). */
export function soltarColumnas(caja: HTMLElement): void {
  caja.querySelectorAll<HTMLElement>('thead th').forEach((celda) => fijarAncho(celda, ''));
}

/** Con la tabla sin deslizar, ninguna columna queda cortada a medias por la columna fija. */
function ensancharAntesDeLaFija(caja: HTMLElement): void {
  const fija = caja.querySelector<HTMLElement>('thead th.sticky');
  if (!fija || caja.scrollWidth <= caja.clientWidth || getComputedStyle(fija).position !== 'sticky') return;
  const celdas = [...fija.parentElement!.children] as HTMLElement[];
  const antes = celdas.slice(0, celdas.indexOf(fija));
  const ajuste = columnaPorEnsanchar(
    antes.map((celda) => ({ inicio: celda.offsetLeft, ancho: celda.offsetWidth })),
    caja.clientWidth - fija.offsetWidth,
  );
  if (ajuste) fijarAncho(antes[ajuste.indice]!, `${ajuste.ancho}px`);
}

/**
 * Vuelve a medir desde los anchos naturales sin mover la vista: al soltar las columnas la tabla se encoge un momento y
 * el navegador recorta lo deslizado, así que se repone al final.
 */
export function alinearColumnas(caja: HTMLElement): void {
  const deslizado = caja.scrollLeft;
  soltarColumnas(caja);
  ensancharAntesDeLaFija(caja);
  caja.scrollLeft = deslizado;
}
