import type { LineaCalculada } from './calculo-de-lineas.js';

export type EstadoDeDescarga = 'no_aplica' | 'pendiente' | 'hecha' | 'revertida';

/** Las líneas que sacan existencia al vender: artículos y platillos por existencia; el combo, por sus componentes. */
export const lineasConDescarga = (lineas: readonly LineaCalculada[]): LineaCalculada[] =>
  lineas.filter((linea) => linea.descarga === 'existencia' && linea.articuloId !== null);

/** Por qué no volvió la mercadería de una venta que se anula (§11.2). */
export const CAUSAS_SIN_DEVOLUCION = ['error_de_registro', 'merma', 'salida_especial'] as const;
export type CausaSinDevolucion = (typeof CAUSAS_SIN_DEVOLUCION)[number];

/** La respuesta a «¿Volvió la mercadería?»; la causa solo cuenta si no volvió. */
export interface DestinoDeLaMercaderia {
  volvio: boolean;
  causa: CausaSinDevolucion | null;
}

/**
 * Si la anulación devuelve la existencia al kardex: cuando volvió, o cuando nunca salió (error de registro). Una merma
 * o una salida especial sí salieron, así que la salida se queda en el kardex y no hay existencia fantasma (S-01).
 */
export const devuelveAlKardex = ({ volvio, causa }: DestinoDeLaMercaderia): boolean =>
  volvio || causa === 'error_de_registro';

const AVISO_DE_CAUSA: Partial<Record<CausaSinDevolucion, string>> = {
  merma:
    'La mercadería queda fuera de la existencia con la salida de la venta anulada. Guarde el soporte de la merma y no registre otra salida por ella.',
  salida_especial:
    'La mercadería queda fuera de la existencia con la salida de la venta anulada. Un retiro o una cortesía puede causar IVA (Ley del IVA art. 3 nums. 7 y 9): consulte a su contador.',
};

const AVISO_DE_PENDIENTE =
  'Parte de la mercadería nunca se descargó del kardex y no volvió: cuando ingrese su compra, registre en Inventarios la salida que corresponda.';

/** Lo que conviene advertir al anular una venta cuya mercadería no volvió. */
export function avisosDeLaMercaderia(destino: DestinoDeLaMercaderia, { pendientes }: { pendientes: number }): string[] {
  if (devuelveAlKardex(destino)) return [];
  const causa = destino.causa ? AVISO_DE_CAUSA[destino.causa] : undefined;
  return [...(causa ? [causa] : []), ...(pendientes > 0 ? [AVISO_DE_PENDIENTE] : [])];
}
