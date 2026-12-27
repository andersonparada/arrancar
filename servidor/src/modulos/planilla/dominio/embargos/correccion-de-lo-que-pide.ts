/**
 * Lo que una orden pide, escrito de nuevo: la cuota, el porcentaje o el tope por mes, si lo tiene el total y lo que manda
 * retener del finiquito.
 */
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { MedidaEnLaLiquidacion } from '../datos-de-descuento.js';
import { validarEnLaLiquidacion, type DatosDeLaMedida } from '../reglas-de-la-liquidacion.js';
import { CambioDeLaOrdenInvalido } from './errores-de-embargo.js';

export interface LoQuePide {
  forma: 'cuota' | 'porcentaje' | 'monto_mensual';
  cuota: string | null;
  porcentaje: string | null;
  montoTotal: string | null;
  /** Sin escribirlos queda lo que la orden tiene; el monto, solo mientras la medida siga siendo «monto ordenado». */
  enLaLiquidacion?: MedidaEnLaLiquidacion | null;
  montoEnLaLiquidacion?: string | null;
  /** Sin escribirlo queda lo que la orden tiene. */
  alcanzaIndemnizacion?: boolean | null;
}

/** Lo que la orden tiene hoy y la corrección no vuelve a preguntar. */
export type OrdenVigente = Pick<DatosDeLaMedida, 'clase' | 'alcanzaIndemnizacion' | 'enLaLiquidacion'> & {
  montoEnLaLiquidacion: string | null;
};

/** Centavos de un número positivo con hasta dos decimales. */
function positivo(texto: string | null, mensaje: string): number {
  const limpio = texto?.trim() ?? '';
  const valor = /^\d{1,12}(\.\d{1,2})?$/.test(limpio) ? aCentavos(limpio) : 0;
  if (valor <= 0) throw new CambioDeLaOrdenInvalido(mensaje);
  return valor;
}

/** Con los cuatro decimales del registro, como se guarda. */
function porcentajeValido(texto: string | null): string {
  const limpio = texto?.trim() ?? '';
  const valor = /^\d{1,3}(\.\d{1,4})?$/.test(limpio) ? Number(limpio) : 0;
  if (valor <= 0) {
    throw new CambioDeLaOrdenInvalido('Escriba el porcentaje, mayor que cero, con hasta cuatro decimales.');
  }
  if (valor > 100) throw new CambioDeLaOrdenInvalido('El porcentaje no pasa de 100.');
  return valor.toFixed(4);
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

/**
 * Suma la medida del finiquito y revisa el conjunto con las mismas reglas del registro, para que no llegue a la base una
 * autorización que ella no admite.
 * @throws CambioDeLaOrdenInvalido o DatoInvalido de la familia `DescuentoEnLaLiquidacion*`.
 */
export function conLaMedidaDelFiniquito(
  nuevo: ReturnType<typeof loQuePideCorregido>,
  { pedido, vigente }: { pedido: LoQuePide; vigente: OrdenVigente },
) {
  const medida = pedido.enLaLiquidacion ?? vigente.enLaLiquidacion;
  const queda = medida === 'monto_ordenado' ? vigente.montoEnLaLiquidacion : null;
  const escrito = pedido.montoEnLaLiquidacion ?? queda;
  const monto =
    escrito === null ? null : positivo(escrito, 'Escriba el monto que la orden manda retener, mayor que cero.');
  const alcanzaIndemnizacion = pedido.alcanzaIndemnizacion ?? vigente.alcanzaIndemnizacion;
  validarEnLaLiquidacion({
    clase: vigente.clase,
    alcanzaIndemnizacion,
    forma: nuevo.forma,
    montoTotalCentavos: nuevo.monto_total === null ? null : aCentavos(nuevo.monto_total),
    enLaLiquidacion: medida,
    montoEnLaLiquidacionCentavos: monto,
  });
  return {
    ...nuevo,
    en_la_liquidacion: medida,
    monto_en_la_liquidacion: monto === null ? null : deCentavos(monto),
    alcanza_indemnizacion: alcanzaIndemnizacion,
  };
}
