import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { camposDeLaClase } from './campos-de-la-clase';
import { errorDelMotivo } from './cierre-de-descuento';
import type { EdicionDeDescuento } from './edicion-de-descuento';

const decimal = (texto: string): number => Number(sinMiles(texto.trim()));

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

/** Al corregir, ¿cambia de qué es la deuda? */
export const cambiaElSubtipo = (edicion: EdicionDeDescuento): boolean =>
  Boolean(edicion.id) && edicion.subtipoOriginal !== null && edicion.subtipoDeDeuda !== edicion.subtipoOriginal;

/** Cambiar de qué es la deuda pide el motivo y no admite cambiar el monto en la misma corrección. */
export function erroresDelCambioDeSubtipo(edicion: EdicionDeDescuento): Record<string, string> {
  if (!cambiaElSubtipo(edicion)) return {};
  const motivo = errorDelMotivo(edicion.motivo);
  const cambiaElMonto = decimal(edicion.montoTotal) !== Number(edicion.montoTotalOriginal || 0);
  return {
    ...(motivo ? { motivo } : {}),
    ...(cambiaElMonto
      ? { montoTotal: 'No cambie el monto en la misma corrección que cambia de qué es la deuda.' }
      : {}),
  };
}
