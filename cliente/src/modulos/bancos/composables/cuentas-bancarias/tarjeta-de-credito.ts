import type { CuentaBancaria, TipoDeCuenta } from '../../servicios/cuentas-bancarias.api';

export const TIPO_TARJETA: TipoDeCuenta = 'tarjeta_de_credito';

/** Si la cuenta es una tarjeta de crédito (un pasivo: su saldo negativo es lo que se debe). */
export const esTarjeta = (cuenta: { tipo: TipoDeCuenta } | null | undefined): boolean => cuenta?.tipo === TIPO_TARJETA;

/** Si hay alguna tarjeta de crédito activa entre las cuentas (el flujo de efectivo lo avisa). */
export const hayTarjetasActivas = (cuentas: readonly CuentaBancaria[]): boolean =>
  cuentas.some((cuenta) => esTarjeta(cuenta) && cuenta.activo);

/** Cómo se rotula el saldo de una cuenta: en tarjetas, «Saldo por pagar» o «Saldo a favor» (dictamen §2.1). */
export function rotuloDeSaldo(tipo: TipoDeCuenta, saldo: string | number): string {
  if (tipo !== TIPO_TARJETA) return 'Saldo';
  return Number(saldo) > 0 ? 'Saldo a favor' : 'Saldo por pagar';
}

/** El saldo de una tarjeta como lo ve el usuario: lo que se debe sale positivo (el servidor lo manda negativo). */
export function saldoPorPagar(saldo: string | number): string {
  const valor = Number(saldo);
  return Math.abs(valor).toFixed(2);
}

/**
 * Un saldo como pasivo (columna «Saldo por pagar» del estado de cuenta): lo que se debe sale positivo y un saldo a favor,
 * negativo. Es el saldo con el signo cambiado.
 */
export function saldoComoPasivo(saldo: string | number): string {
  const centavos = Math.round(Number(saldo) * 100);
  return (centavos === 0 ? 0 : -centavos / 100).toFixed(2);
}

/**
 * Las tarjetas que pueden ser la principal de otra (tarjeta bimonetaria): del mismo emisor, distintas de ella y que no
 * sean a su vez secundarias de otra; por nombre. El servidor valida igual.
 */
export function tarjetasPrincipalesPosibles(
  cuentas: CuentaBancaria[],
  elegida: { id: string | null; bancoId: string | null },
): CuentaBancaria[] {
  return cuentas
    .filter(
      (cuenta) =>
        esTarjeta(cuenta) &&
        cuenta.bancoId === elegida.bancoId &&
        cuenta.id !== elegida.id &&
        cuenta.tarjetaPrincipalId === null,
    )
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/** Lo que queda del límite de crédito (límite menos saldo por pagar, en centavos); `null` si no tiene límite. */
export function disponibleDeCredito(cuenta: Pick<CuentaBancaria, 'limiteDeCredito' | 'saldo'>): string | null {
  if (cuenta.limiteDeCredito === null) return null;
  const centavos = Math.round(Number(cuenta.limiteDeCredito) * 100) + Math.round(Number(cuenta.saldo) * 100);
  return (centavos / 100).toFixed(2);
}
