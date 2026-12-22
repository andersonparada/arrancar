import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { avisoDeDescuentos } from '../avisos-de-descuentos-por-rotulo.js';
import type { ContextoDeEmbargos } from '../contexto-de-embargos.js';
import { embargosQueCorren } from '../descuentos-programados.js';
import type { EmbargoFijado } from '../embargos-fijados.js';
import type { DescuentoDeCalculo } from '../entrada.js';
import { faltaDeLaCuotaDelMes } from '../pedido-en-la-liquidacion.js';
import type { AvisoDeRecibo } from '../salida.js';

/** Con `lo_que_falta_del_mes`, la orden que no retiene nada porque la planilla del mes ya cubrió su cuota. */
const cuotaYaCubierta = (orden: DescuentoDeCalculo): boolean =>
  orden.enLaLiquidacion === 'lo_que_falta_del_mes' && orden.saldo !== 0 && faltaDeLaCuotaDelMes(orden) === 0;

/** Con `monto_ordenado` en una orden con tope por mes, la parte de la cuota del mes que nadie retuvo todavía. */
function avisoDeFaltante(orden: DescuentoDeCalculo): AvisoDeRecibo[] {
  if (orden.forma !== 'monto_mensual' || orden.enLaLiquidacion !== 'monto_ordenado') return [];
  const falta = Math.min(faltaDeLaCuotaDelMes(orden), orden.saldo ?? Infinity);
  if (falta <= 0) return [];
  return [{ ...avisoDeDescuentos('cuota_del_mes_con_faltante', orden.id), monto: deCentavos(falta) }];
}

/**
 * Los avisos de la cuota del mes en el finiquito; no bloquean. El faltante nunca se suma solo a lo retenido, y sale
 * también con la línea ajustada a mano: lo retenido en el finiquito no cubre la cuota del mes.
 */
export function avisosDeLaCuotaDelMes(
  contexto: ContextoDeEmbargos,
  fijados: readonly EmbargoFijado[],
): AvisoDeRecibo[] {
  const calculadas = embargosQueCorren(contexto);
  const cubiertas = calculadas.filter(cuotaYaCubierta);
  return [
    ...cubiertas.map(({ id }) => avisoDeDescuentos('cuota_del_mes_ya_cubierta', id)),
    ...[...calculadas, ...fijados.map(({ descuento }) => descuento)].flatMap(avisoDeFaltante),
  ];
}
