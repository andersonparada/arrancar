import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { repartirEnCuotas } from './cuotas-de-tarjeta.js';
import { CuotasInvalidas } from './errores-de-cortes.js';
import type { ParteDeApertura } from './partes-de-apertura.js';

/** Una tarjeta no tiene cheques ni saldo global de antes (docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md §4.4). */
const PARTES_QUE_UNA_TARJETA_NO_ADMITE: readonly ParteDeApertura[] = [
  'cheque_en_circulacion',
  'cheque_posfechado',
  'saldo_global',
];

export class ParteNoAdmitidaEnTarjeta extends ReglaDeNegocioInfringida {
  readonly codigo = 'parte_no_admitida_en_tarjeta';

  constructor() {
    super(
      'Una tarjeta de crédito no tiene cheques ni saldo global: cargue el saldo por pagar del emisor, los consumos que aún no cobró, las compras en cuotas, los pagos en tránsito o los errores del emisor.',
    );
  }
}

export class CompraEnCuotasSoloEnTarjeta extends ReglaDeNegocioInfringida {
  readonly codigo = 'compra_en_cuotas_solo_en_tarjeta';

  constructor() {
    super('Las compras en cuotas pendientes son solo de las tarjetas de crédito.');
  }
}

/**
 * Exige que la parte sea de las que admite el tipo de cuenta: la tarjeta no lleva cheques ni saldo global, y las compras en
 * cuotas pendientes son solo de la tarjeta.
 * @throws ParteNoAdmitidaEnTarjeta, CompraEnCuotasSoloEnTarjeta
 */
export function exigirParteAdmitida(parte: ParteDeApertura, esTarjeta: boolean): void {
  if (esTarjeta && PARTES_QUE_UNA_TARJETA_NO_ADMITE.includes(parte)) throw new ParteNoAdmitidaEnTarjeta();
  if (!esTarjeta && parte === 'compra_en_cuotas') throw new CompraEnCuotasSoloEnTarjeta();
}

/**
 * Reparte lo que falta facturar de una compra en cuotas en las cuotas pendientes al corte (de 1 a 60; la última absorbe el
 * redondeo). Las cuotas se numeran desde 1: son las que faltan, no las de la compra original.
 * @returns los montos en centavos.
 * @throws CuotasInvalidas si falta la cantidad, no es un entero de 1 a 60 o el monto no alcanza.
 */
export function repartirCuotasPendientes(totalEnCentavos: number, cantidad: number | null | undefined): number[] {
  if (cantidad === null || cantidad === undefined) {
    throw new CuotasInvalidas('Escriba cuántas cuotas faltan por facturar.');
  }
  if (cantidad === 1) return [totalEnCentavos];
  return repartirEnCuotas(totalEnCentavos, cantidad);
}
