import { etiquetaDe, type DocumentoPorCobrar } from '../documento-por-cobrar.js';
import { FechaDeCobroInvalida } from './errores-de-cobros.js';
import { SoloSaldosIniciales } from './errores-de-apertura.js';

/** Con la cuenta de apertura solo se da por cobrado lo que vino de la carga inicial. @throws SoloSaldosIniciales */
export function exigirSoloSaldosIniciales(documentos: readonly DocumentoPorCobrar[]): void {
  const otro = documentos.find(({ origen }) => origen !== 'saldo_inicial');
  if (otro) throw new SoloSaldosIniciales(etiquetaDe(otro));
}

export interface FechaDeLaApertura {
  cargaCerrada: boolean;
  fechaDeInicio: string;
  fecha: string | undefined;
  hoy: string;
}

/**
 * Con la carga abierta, la fecha de inicio; ya cerrada es la corrección de un error, con la fecha elegida (hoy por
 * omisión), ni futura ni anterior al inicio.
 * @throws FechaDeCobroInvalida
 */
export function fechaDeLaApertura({ cargaCerrada, fechaDeInicio, fecha, hoy }: FechaDeLaApertura): string {
  if (!cargaCerrada) return fechaDeInicio;
  const elegida = fecha ?? hoy;
  if (elegida > hoy || elegida < fechaDeInicio) throw new FechaDeCobroInvalida(fechaDeInicio);
  return elegida;
}
