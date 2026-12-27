/** Lo que una orden pide, escrito de nuevo: la cuota, el porcentaje o el tope por mes y, si lo tiene, el total. */
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { CambioDeLaOrdenInvalido } from './errores-de-embargo.js';

export interface LoQuePide {
  forma: 'cuota' | 'porcentaje' | 'monto_mensual';
  cuota: string | null;
  porcentaje: string | null;
  montoTotal: string | null;
}

/** Centavos o centésimas de un número positivo con hasta dos decimales. */
function positivo(texto: string | null, mensaje: string): number {
  const limpio = texto?.trim() ?? '';
  const valor = /^\d{1,12}(\.\d{1,2})?$/.test(limpio) ? aCentavos(limpio) : 0;
  if (valor <= 0) throw new CambioDeLaOrdenInvalido(mensaje);
  return valor;
}

function porcentajeValido(texto: string | null): string {
  const valor = positivo(texto, 'Escriba el porcentaje, mayor que cero.');
  if (valor > 10_000) throw new CambioDeLaOrdenInvalido('El porcentaje no pasa de 100.');
  return deCentavos(valor);
}

/** Las columnas como quedarían, con los nombres de la base. @throws CambioDeLaOrdenInvalido */
export function loQuePideCorregido({ forma, cuota, porcentaje, montoTotal }: LoQuePide) {
  const esCuota = forma !== 'porcentaje';
  return {
    forma,
    cuota: esCuota ? deCentavos(positivo(cuota, 'Escriba la cuota, mayor que cero.')) : null,
    porcentaje: esCuota ? null : porcentajeValido(porcentaje),
    monto_total: montoTotal === null ? null : deCentavos(positivo(montoTotal, 'El total debe ser mayor que cero.')),
  };
}
