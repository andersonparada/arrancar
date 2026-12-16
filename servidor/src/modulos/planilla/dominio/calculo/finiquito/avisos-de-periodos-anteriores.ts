import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { AvisoDeRecibo } from '../salida.js';
import { inicioDelPeriodoDeLaPrestacion } from './fechas.js';
import { periodosDeLaPrestacion } from './periodos-de-prestacion.js';
import type { ComputoDeFiniquito, EntradaDeFiniquito } from './tipos.js';

const PRESTACIONES = ['aguinaldo', 'bono_14'] as const;

/**
 * Los avisos del período anterior de aguinaldo y Bono 14 (P-37, respuesta del 2026-12-14); ninguna opción deja de avisar:
 * `periodo_anterior_sin_historial` por cada período que no se calculó por falta de prueba (la persona entra en la
 * contingencia y se corrige con el ajuste de línea o con PL-13), y `prestacion_anterior_sin_pago_registrado` por cada
 * período anterior que se calculó sin ningún pago registrado en el sistema.
 */
export function avisosDeLosPeriodosAnteriores(
  entrada: EntradaDeFiniquito,
  computos: readonly ComputoDeFiniquito[],
): AvisoDeRecibo[] {
  return PRESTACIONES.filter((prestacion) => entrada.prestaciones.includes(prestacion)).flatMap((prestacion) => {
    const enCurso = inicioDelPeriodoDeLaPrestacion(prestacion, entrada.fechaDeFin);
    const omitidos = periodosDeLaPrestacion(prestacion, entrada).omitidos.map((inicio) => ({
      codigo: 'periodo_anterior_sin_historial',
      detalle: `${prestacion} ${inicio}`,
    }));
    const sinPago = computos
      .filter((c) => c.prestacion === prestacion && c.periodoDePrestacion !== null && c.periodoDePrestacion < enCurso)
      .filter((c) => c.yaPagado === 0 && c.calculado > 0 && c.parametros['cerradoAlCorte'] !== true)
      .map((c) => ({
        codigo: 'prestacion_anterior_sin_pago_registrado',
        detalle: `${prestacion} ${c.periodoDePrestacion}`,
      }));
    return [...omitidos, ...sinPago];
  });
}

/**
 * `pago_mayor_que_el_pendiente_del_saldo`: lo pagado después del corte supera lo que el saldo inicial declaraba pendiente
 * de un período cerrado. El monto queda en 0 y el exceso **no se descuenta solo** de otros rubros (CT arts. 99 y 100): si
 * la empresa lo quiere recuperar, usa una deducción manual con motivo. El detalle lleva la diferencia.
 */
export function avisosDePagoMayorQueElPendiente(computos: readonly ComputoDeFiniquito[]): AvisoDeRecibo[] {
  return computos
    .filter((c) => c.parametros['cerradoAlCorte'] === true && c.yaPagado > c.calculado)
    .map((c) => ({
      codigo: 'pago_mayor_que_el_pendiente_del_saldo',
      detalle: `${c.prestacion} ${c.periodoDePrestacion} ${deCentavos(c.yaPagado - c.calculado)}`,
    }));
}
