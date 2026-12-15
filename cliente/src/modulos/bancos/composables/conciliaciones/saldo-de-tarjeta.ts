import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { MONEDA_BASE } from '@/modulos/core/utilidades/opciones-de-moneda';
import { aCentavos, deCentavos } from '../comunes/centavos';
import { normalizarMonto } from './comparacion-de-saldo';

/**
 * En una tarjeta de crédito el servidor guarda los saldos con el signo de los libros (lo que se debe es negativo) y el
 * emisor los dice al revés (lo que se debe es positivo). Estas funciones pasan de uno a otro; el cero no lleva signo.
 */
export function negarMonto(monto: string): string {
  const centavos = aCentavos(monto);
  return centavos === 0 ? '0.00' : deCentavos(-centavos);
}

/** Lo que escribió el usuario como lo dice el emisor, con el signo de los libros; `null` si no es un importe válido. */
export function delEmisorALibros(texto: string): string | null {
  const monto = normalizarMonto(texto);
  return monto === null ? null : negarMonto(monto);
}

/** Un saldo de libros como lo dice el emisor en tarjetas (los demás, tal cual); `null` queda `null`. */
export function saldoSegunElEmisor(monto: string | null, esTarjeta: boolean): string | null {
  return monto !== null && esTarjeta ? negarMonto(monto) : monto;
}

/**
 * Lo que dice la pantalla de una tarjeta cuando el emisor y el cálculo no coinciden. `diferencia` es calculado menos
 * transcrito, ambos con signo de libros: si es positiva, el emisor dice que se debe más.
 */
export function textoDeDiferenciaDeTarjeta(diferencia: string, moneda = MONEDA_BASE): string {
  const centavos = aCentavos(diferencia);
  const monto = formatearMonto(deCentavos(Math.abs(centavos)), moneda);
  const lado = centavos > 0 ? 'más' : 'menos';
  return `Difiere en ${monto}: el emisor dice que se debe ${monto} ${lado} que el saldo calculado. Revise las marcas de documentos y cuotas, o registre el interés, la comisión o el cargo que falte como nota de débito.`;
}
