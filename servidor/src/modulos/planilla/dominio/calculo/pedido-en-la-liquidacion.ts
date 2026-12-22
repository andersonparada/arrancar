import type { ContextoDeEmbargos } from './contexto-de-embargos.js';
import { pedidoDe } from './descuentos-programados.js';
import { porcentajeDe } from './dinero.js';
import type { DescuentoDeCalculo } from './entrada.js';

/**
 * Lo que la orden manda retener de la liquidación antes de aplicar los límites (PL-8f, §23.5): `no_alcanza` nada,
 * `porcentaje_de_la_orden` su porcentaje de la base, `hasta_el_limite` todo lo que la ley deja (la base; el tope lo pone el
 * límite), `monto_ordenado` el monto de la orden y `lo_que_falta_del_mes` la cuota mensual menos lo ya retenido en el mes,
 * la única medida que rige el tope del mes. Ninguna pide más que el saldo.
 */
export function pedidoEnLaLiquidacion(descuento: DescuentoDeCalculo, base: number): number {
  const { enLaLiquidacion, porcentaje, montoEnLaLiquidacion, saldo } = descuento;
  const medido = {
    no_alcanza: 0,
    porcentaje_de_la_orden: porcentajeDe(base, porcentaje ?? '0'),
    hasta_el_limite: base,
    monto_ordenado: montoEnLaLiquidacion ?? 0,
    lo_que_falta_del_mes: faltaDeLaCuotaDelMes(descuento),
  }[enLaLiquidacion ?? 'no_alcanza'];
  return saldo === null ? medido : Math.min(medido, Math.max(0, saldo));
}

/** Lo que falta para cubrir la cuota mensual de la orden con lo ya retenido en el mes. */
export const faltaDeLaCuotaDelMes = ({ cuota, descontadoEnElMes }: DescuentoDeCalculo): number =>
  Math.max(0, (cuota ?? 0) - descontadoEnElMes);

/** Lo que el descuento pide en este recibo: la cuota de la planilla ordinaria o lo que manda la orden en el finiquito. */
export const pedidoDel = (contexto: ContextoDeEmbargos, descuento: DescuentoDeCalculo, base: number): number =>
  contexto.enLaLiquidacion === true ? pedidoEnLaLiquidacion(descuento, base) : pedidoDe(descuento, base);

/**
 * Lo que queda sin retener de lo pedido. En el finiquito, una orden «hasta el límite» pide todo lo que la ley deja: lo que
 * pasa del tope no es una orden incumplida, y solo si no se retiene nada (sin margen) queda pendiente para avisar al juzgado.
 */
export function pendienteDel(
  contexto: ContextoDeEmbargos,
  descuento: DescuentoDeCalculo,
  montos: { pedido: number; monto: number },
): number {
  const hastaElLimite = contexto.enLaLiquidacion === true && descuento.enLaLiquidacion === 'hasta_el_limite';
  return hastaElLimite && montos.monto > 0 ? 0 : montos.pedido - montos.monto;
}
