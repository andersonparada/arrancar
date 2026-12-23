import type { DestinoDelDineroAlRechazar } from '../../../core/contratos/cuentas-por-cobrar.contratos.js';
import type { Cobro } from './cobro.js';
import { destinoDelDinero } from './eventos-de-cobros.js';
import {
  ChequeEnTurnoSinRespuesta,
  ChequeSigueEnLaCaja,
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

const igualado = (texto: string | null): string => (texto ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

/** El mismo cheque es el de igual número y banco, sin espacios sobrantes ni mayúsculas. */
const esElMismoCheque = (uno: Cobro, otro: Cobro): boolean =>
  igualado(uno.referencia) === igualado(otro.referencia) &&
  igualado(uno.bancoDelCheque) === igualado(otro.bancoDelCheque);

/**
 * Los recibos que cubre el rechazo (§8.5): el pedido y los demás vigentes de su mismo pago con el mismo cheque, porque
 * uno que abonó deuda fiscal y de control salió en dos recibos y rebota entero. Otro cheque del mismo pago se rechaza
 * por separado.
 * @throws CobroNoEsCheque, CobroNoVigente
 */
export function recibosDelCheque(pedido: Cobro, delPago: readonly Cobro[]): Cobro[] {
  if (pedido.medio !== 'cheque') throw new CobroNoEsCheque();
  if (pedido.estado !== 'vigente') throw new CobroNoVigente();
  return delPago.filter(
    (otro) => otro.estado === 'vigente' && otro.medio === 'cheque' && esElMismoCheque(pedido, otro),
  );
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

/**
 * Con el turno del recibo abierto no se supone que el cheque ya salió: se pregunta, y hoy solo se acepta que sí
 * (respuestas del representante del 2026-12-22 y 2026-12-23). `responsable` es nulo si no hay nada que preguntar.
 * @throws ChequeEnTurnoSinRespuesta, ChequeSigueEnLaCaja
 */
export function exigirSalidaDeLaCaja(responsable: string | null, yaSalio: boolean | undefined): void {
  if (responsable === null) return;
  if (yaSalio === undefined) throw new ChequeEnTurnoSinRespuesta(responsable);
  if (!yaSalio) throw new ChequeSigueEnLaCaja();
}

/** Dónde estaba el dinero al rebotar: es de donde sale en el reverso contable. */
export function destinoAlRechazar(
  cobro: Pick<Cobro, 'forma' | 'medio' | 'movimientoId' | 'depositoDeEfectivoId'>,
  movimientoDeRechazoId: string | null,
): DestinoDelDineroAlRechazar {
  if (cobro.movimientoId ?? movimientoDeRechazoId ?? cobro.depositoDeEfectivoId) return 'banco';
  const destino = destinoDelDinero(cobro);
  return destino === 'caja' ? 'sin_identificar' : destino;
}
