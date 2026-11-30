import type { BalanceGeneral, FlujoDeEfectivo } from '../servicios/estados.api';
import { avisoDeDescuadre, filaDeTotal, filasDeSeccion, type FilaDeTabla } from './estados-de-pantalla';

const esCero = (texto: string): boolean => Number(texto) === 0;

/** Activo, pasivo y patrimonio: las secciones de cada uno seguidas de su total. */
export function filasDelBalance(balance: BalanceGeneral): FilaDeTabla[] {
  const grupos = [
    { prefijo: 'activo', nombre: 'Total del activo', total: balance.totalActivo },
    { prefijo: 'pasivo', nombre: 'Total del pasivo', total: balance.totalPasivo },
    { prefijo: 'patrimonio', nombre: 'Total del patrimonio', total: balance.totalPatrimonio },
  ];
  return grupos.flatMap(({ prefijo, nombre, total }) => [
    ...balance.secciones.filter((s) => s.clave.startsWith(prefijo)).flatMap(filasDeSeccion),
    filaDeTotal(`total_${prefijo}`, nombre, total),
  ]);
}

/** Operación, inversión y financiamiento, luego la variación y el efectivo al inicio y al final. */
export function filasDelFlujo(flujo: FlujoDeEfectivo): FilaDeTabla[] {
  const sinClasificar = esCero(flujo.sinClasificar.actual) && esCero(flujo.sinClasificar.anterior);
  return [
    ...[flujo.operacion, flujo.inversion, flujo.financiamiento].flatMap(filasDeSeccion),
    ...(sinClasificar ? [] : [filaDeTotal('sin_clasificar', 'Cuentas sin clase de flujo', flujo.sinClasificar)]),
    filaDeTotal('variacion', 'Variación del efectivo', flujo.variacionDelEfectivo),
    filaDeTotal('inicio', 'Efectivo al inicio del período', flujo.efectivoAlInicio),
    filaDeTotal('final', 'Efectivo al final del período', flujo.efectivoAlFinal),
  ];
}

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
