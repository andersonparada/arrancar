import { diaDeEntrada, porqueNoAntes, type DocumentoPorCobrar } from './documento-por-cobrar.js';
import { FechaDeAplicacionInvalida } from './errores-de-aplicaciones.js';
import { CastigoAntesDelInicio } from './errores-de-castigos.js';
import { hayDeSaldoInicial } from './fecha-de-inicio.js';

/** Lo que limita la fecha de un castigo por un monto dado. */
export interface LimitesDelCastigo {
  cargo: DocumentoPorCobrar;
  fechaDeInicio: string | null;
  /** El primer día en que el monto cabe en el saldo, si se reabrió después de la entrada del cargo. */
  reabiertoEl: string | null;
}

export interface FechaMinimaDeCastigo {
  fecha: string;
  /** La frase que la explica: la misma en la ventana y en el rechazo. */
  motivo: string;
  esElInicio: boolean;
}

export const legible = (fecha: string): string => fecha.split('-').reverse().join('/');

function porLaEntrada(cargo: DocumentoPorCobrar): FechaMinimaDeCastigo {
  const fecha = diaDeEntrada(cargo);
  const porque = porqueNoAntes(fecha, [cargo]) ?? 'es la fecha del documento';
  return { fecha, motivo: `No antes del ${legible(fecha)}: ${porque}.`, esElInicio: false };
}

/** La mayor entre el día de entrada, la fecha de inicio (solo en un saldo inicial) y el día en que el monto cabe. */
export function fechaMinimaDeCastigo({ cargo, fechaDeInicio, reabiertoEl }: LimitesDelCastigo): FechaMinimaDeCastigo {
  let minima = porLaEntrada(cargo);
  if (hayDeSaldoInicial([cargo]) && fechaDeInicio !== null && fechaDeInicio > minima.fecha) {
    const motivo = `Es un saldo inicial: no antes de la fecha de inicio, ${legible(fechaDeInicio)}.`;
    minima = { fecha: fechaDeInicio, motivo, esElInicio: true };
  }
  if (reabiertoEl !== null && reabiertoEl > minima.fecha) {
    const motivo = `El saldo de este documento se reabrió el ${legible(reabiertoEl)}. Use esa fecha o una posterior.`;
    minima = { fecha: reabiertoEl, motivo, esElInicio: false };
  }
  return minima;
}

/** @throws FechaDeAplicacionInvalida */
export function exigirFechaNoFutura(fecha: string, hoy: string, minima: FechaMinimaDeCastigo): void {
  if (fecha > hoy) throw new FechaDeAplicacionInvalida(minima.fecha, null, 'La fecha del castigo no puede ser futura.');
}

/** @throws FechaDeAplicacionInvalida, CastigoAntesDelInicio */
export function exigirFechaDesdeLaMinima(fecha: string, hoy: string, minima: FechaMinimaDeCastigo): void {
  exigirFechaNoFutura(fecha, hoy, minima);
  if (fecha >= minima.fecha) return;
  if (minima.esElInicio) throw new CastigoAntesDelInicio(minima.motivo);
  throw new FechaDeAplicacionInvalida(minima.fecha, null, minima.motivo);
}
