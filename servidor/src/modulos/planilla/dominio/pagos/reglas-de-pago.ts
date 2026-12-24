import { esFechaIso } from '../fecha-iso.js';
import { motivoValido } from '../motivos-de-planilla.js';
import type { ReciboPorPagar } from './datos-de-pago.js';
import {
  FechaDePagoInvalida,
  MotivoDePagoInvalido,
  PagadorInvalido,
  RecibosDelPagoInvalidos,
  ReciboNoPagable,
  ReciboSinCuentaBancaria,
  ReciboYaPagado,
} from './errores-de-pago.js';

/** Los ids pedidos: al menos uno y ninguno repetido. @throws RecibosDelPagoInvalidos */
export function exigirIdsDeRecibos(ids: readonly string[]): void {
  if (ids.length === 0) throw new RecibosDelPagoInvalidos('Elija al menos un recibo para pagar.');
  if (new Set(ids).size !== ids.length) throw new RecibosDelPagoInvalidos('Hay recibos repetidos en el pago.');
}

/**
 * Un recibo se paga entero y una sola vez, y solo si su planilla está aprobada y él sigue vigente: el neto en cero no
 * se paga.
 * @throws ReciboYaPagado, ReciboNoPagable
 */
export function exigirReciboPagable(recibo: ReciboPorPagar): void {
  if (recibo.estadoDePago === 'pagado') throw new ReciboYaPagado();
  if (!recibo.vigente) throw new ReciboNoPagable('su planilla se anuló.');
  if (recibo.estadoDeLaPlanilla !== 'aprobada') throw new ReciboNoPagable('su planilla no está aprobada.');
  if (recibo.estadoDePago === 'sin_pago' || recibo.netoCentavos <= 0) {
    throw new ReciboNoPagable('no tiene nada que pagar (neto en cero).');
  }
}

/** La suma de los netos de los recibos, en centavos: el monto de un pago lo calcula el servidor (S16). */
export function totalDeLosRecibos(recibos: readonly Pick<ReciboPorPagar, 'netoCentavos'>[]): number {
  return recibos.reduce((suma, { netoCentavos }) => suma + netoCentavos, 0);
}

/** La fecha de un pago o retiro: real y no futura. @throws FechaDePagoInvalida */
export function exigirFechaDePago(fecha: string, hoy: string): void {
  if (!esFechaIso(fecha) || fecha > hoy) throw new FechaDePagoInvalida();
}

/** El motivo escrito sin espacios sobrantes. @throws MotivoDePagoInvalido */
export function exigirMotivoDePago(motivo: string | null | undefined): string {
  const limpio = motivoValido(motivo);
  if (limpio === null) throw new MotivoDePagoInvalido();
  return limpio;
}

/** Quien paga sin banco, con su nombre limpio. @throws PagadorInvalido */
export function exigirPagador(texto: string | null | undefined): string {
  const limpio = texto?.trim() ?? '';
  if (limpio.length < 3 || limpio.length > 150) throw new PagadorInvalido();
  return limpio;
}

/**
 * Para transferir, cada persona debe tener banco y número de cuenta. Devuelve la cuenta de cada recibo; si faltan, las
 * nombra a todas juntas (cada persona una vez, por nombre).
 * @throws ReciboSinCuentaBancaria
 */
export function exigirCuentasCompletas<Cuenta extends { banco: string | null; numeroDeCuenta: string | null }>(
  recibos: readonly ReciboPorPagar[],
  cuentas: ReadonlyMap<string, Cuenta>,
): Cuenta[] {
  const completa = ({ trabajadorId }: ReciboPorPagar): boolean => {
    const cuenta = cuentas.get(trabajadorId);
    return Boolean(cuenta?.banco && cuenta.numeroDeCuenta);
  };
  const faltan = new Map(recibos.filter((r) => !completa(r)).map((r) => [r.trabajadorId, r.nombreDelTrabajador]));
  if (faltan.size > 0) throw new ReciboSinCuentaBancaria([...faltan.values()].sort((a, b) => a.localeCompare(b, 'es')));
  return recibos.map(({ trabajadorId }) => cuentas.get(trabajadorId)!);
}
