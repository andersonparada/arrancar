import type { BalanceGeneral, FlujoDeEfectivo } from '../servicios/estados.api';
import { avisoDeDescuadre } from './estados-de-pantalla';

const esCero = (texto: string): boolean => Number(texto) === 0;

/** Lo que debe decir la pantalla cuando el balance no cuadra. */
export const avisoDelBalance = (balance: BalanceGeneral): string | null =>
  avisoDeDescuadre(balance.cuadra, 'El activo no es igual al pasivo más el patrimonio.');

/** Lo que debe decir la pantalla cuando el flujo no cuadra o quedan cuentas sin clase de flujo. */
export function avisoDelFlujo(flujo: FlujoDeEfectivo): string | null {
  const todoClasificado = esCero(flujo.sinClasificar.actual) && esCero(flujo.sinClasificar.anterior);
  if (!todoClasificado) {
    return 'Hay cuentas de balance sin clase de flujo, por eso el flujo puede estar incompleto. Asígnele su clase en la nomenclatura.';
  }
  return avisoDeDescuadre(
    flujo.cuadra,
    'La variación del flujo no coincide con lo que variaron las cuentas de efectivo.',
  );
}
