import type { Cobro } from './cobro.js';
import {
  CobroNoEsCheque,
  CobroNoVigente,
  DebitoDelRechazoSinIndicar,
  DebitoDelRechazoYaDefinido,
  FechaDeRechazoInvalida,
} from './errores-de-rechazo.js';
import { BancosNoDisponible } from './errores-de-cobros.js';

/** Lo que el usuario dice sobre el débito del banco cuando el cheque no entró por un movimiento de Bancos. */
export interface DebitoPedido {
  cuentaBancariaId?: string | undefined;
  sinDebitoEnElBanco?: boolean | undefined;
}

/** De qué cuenta sale el débito: la del movimiento con que entró el cheque, la que se elige, o ninguna. */
export type DebitoDelRechazo =
  | { tipo: 'del_movimiento'; movimientoId: string }
  | { tipo: 'de_la_cuenta'; cuentaBancariaId: string }
  | { tipo: 'sin_debito' };

/**
 * Los recibos que cubre el rechazo (§8.5): el pedido y los demás vigentes de su mismo pago, porque un cheque que abonó
 * deuda fiscal y de control salió en dos recibos y rebota entero.
 * @throws CobroNoEsCheque, CobroNoVigente
 */
export function recibosDelCheque(pedido: Cobro, delPago: readonly Cobro[]): Cobro[] {
  if (pedido.medio !== 'cheque') throw new CobroNoEsCheque();
  if (pedido.estado !== 'vigente') throw new CobroNoVigente();
  return delPago.filter(({ estado, medio }) => estado === 'vigente' && medio === 'cheque');
}

/** @throws FechaDeRechazoInvalida si es futura o anterior a la de algún recibo. */
export function fechaDelRechazo(recibos: readonly Cobro[], pedida: string | undefined, hoy: string): string {
  const fecha = pedida ?? hoy;
  const minima = recibos.reduce((mayor, recibo) => (recibo.fecha > mayor ? recibo.fecha : mayor), '');
  if (fecha > hoy || fecha < minima) throw new FechaDeRechazoInvalida(minima);
  return fecha;
}

/**
 * De dónde sale el débito del banco (§8.5 y §24.8-E). Un depósito o una nota ligada se debitan en su misma cuenta.
 * Un cheque recibido en caja o directo no tiene movimiento: con Bancos activo hay que decir en qué cuenta lo debitaron
 * o que no lo debitaron (el concepto «Cheque rechazado» no se puede elegir a mano en Bancos).
 * @throws DebitoDelRechazoYaDefinido, DebitoDelRechazoSinIndicar, BancosNoDisponible
 */
export function debitoDelRechazo(recibo: Cobro, pedido: DebitoPedido, bancosActivo: boolean): DebitoDelRechazo {
  const debito =
    recibo.movimientoId === null
      ? debitoQueSeElige(pedido, bancosActivo)
      : debitoDelMovimiento(recibo.movimientoId, pedido);
  if (debito.tipo !== 'sin_debito' && !bancosActivo) throw new BancosNoDisponible();
  return debito;
}

function debitoDelMovimiento(movimientoId: string, pedido: DebitoPedido): DebitoDelRechazo {
  if (pedido.cuentaBancariaId || pedido.sinDebitoEnElBanco) throw new DebitoDelRechazoYaDefinido();
  return { tipo: 'del_movimiento', movimientoId };
}

function debitoQueSeElige(pedido: DebitoPedido, bancosActivo: boolean): DebitoDelRechazo {
  const { cuentaBancariaId, sinDebitoEnElBanco } = pedido;
  if (cuentaBancariaId && !sinDebitoEnElBanco) return { tipo: 'de_la_cuenta', cuentaBancariaId };
  if (cuentaBancariaId || (bancosActivo && !sinDebitoEnElBanco)) throw new DebitoDelRechazoSinIndicar();
  return { tipo: 'sin_debito' };
}
