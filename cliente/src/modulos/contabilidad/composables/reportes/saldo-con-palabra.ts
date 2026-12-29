/**
 * Lógica pura: un saldo se lee sin signo y con su palabra. La contabilidad los manda con el Debe en positivo y el Haber
 * en negativo, y una deuda normal («Proveedores −Q 1,360.00») parecía un saldo al revés (QA-16). Uno contrario a la
 * naturaleza de la cuenta se sigue notando por la palabra. Las diferencias conservan su signo y no usan esto.
 */
import { formatearMonto } from '@/modulos/core/utilidades/formato';

export function saldoConPalabra(monto: string): string {
  const valor = Number(monto);
  const sinSigno = formatearMonto(monto.replace(/^-/, ''));
  if (valor === 0 || Number.isNaN(valor)) return sinSigno;
  return `${sinSigno} ${valor > 0 ? 'deudor' : 'acreedor'}`;
}
