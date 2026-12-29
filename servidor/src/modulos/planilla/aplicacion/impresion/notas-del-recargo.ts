import type { DetalleDeNovedad } from '../dto/impresion.dto.js';

const POR_HORA = 'El precio de la hora extra ya incluye su recargo.';
/** A destajo no hay hora extra: el recargo va en el precio de la unidad. */
const POR_UNIDAD = 'El precio de cada unidad con recargo ya lo incluye.';

/** Una nota por cada clase de precio con recargo que haya en el recibo. */
export function notasDelRecargo(conRecargo: readonly Pick<DetalleDeNovedad, 'producido'>[]): string[] {
  return [
    ...(conRecargo.some(({ producido }) => !producido) ? [POR_HORA] : []),
    ...(conRecargo.some(({ producido }) => producido) ? [POR_UNIDAD] : []),
  ];
}
