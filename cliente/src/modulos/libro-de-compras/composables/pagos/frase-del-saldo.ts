import { formatearMonto } from '@/modulos/core/utilidades/formato';

/** Lo que queda de la factura; con un pago sin aclarar no se dice que no queda nada. */
export function fraseDelSaldo(saldo: number, porAclarar: boolean): string {
  if (saldo > 0) return `Falta por pagar ${formatearMonto(saldo)}.`;
  if (saldo < 0) return `El proveedor le debe ${formatearMonto(-saldo)}.`;
  return porAclarar ? 'No queda saldo por pagar; falta aclarar cómo se pagó.' : 'No queda nada pendiente.';
}
