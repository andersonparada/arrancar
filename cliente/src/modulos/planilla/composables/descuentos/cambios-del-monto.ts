import { camposDeLaClase } from './campos-de-la-clase';
import type { EdicionDeDescuento } from './edicion-de-descuento';

const decimal = (texto: string): number => Number(texto.trim().replace(',', '.'));

/** En una deuda con el patrono que se corrige, cuánto sube lo que debe (0 si no sube). */
export function aumentoDeLaDeuda(edicion: EdicionDeDescuento): number {
  if (!edicion.id || edicion.clase !== 'deuda_con_el_patrono') return 0;
  const nuevo = decimal(edicion.montoTotal);
  return Math.max(0, Math.round((nuevo - Number(edicion.montoTotalOriginal || 0)) * 100) / 100);
}

/** El monto total baja: es condonar la diferencia. */
export const montoTotalBaja = (edicion: EdicionDeDescuento): boolean =>
  Boolean(edicion.id) &&
  camposDeLaClase(edicion.clase).montoTotalObligatorio &&
  decimal(edicion.montoTotal) < Number(edicion.montoTotalOriginal || 0);
