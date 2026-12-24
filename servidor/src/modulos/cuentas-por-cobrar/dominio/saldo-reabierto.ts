import { FechaDeAplicacionInvalida } from './errores-de-aplicaciones.js';
import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** El día escrito como se lee: `DD/MM/AAAA`. */
const legible = (fecha: string): string => fecha.split('-').reverse().join('/');

/**
 * Lo que se rebaja de un saldo reabierto (un cobro o un castigo anulado, un cheque rechazado, una recuperación) cuenta
 * desde el primer día en que cabe en ese corte y en los siguientes. Lo que no es un cobro se rechaza antes de ese día.
 * @throws FechaDeAplicacionInvalida
 */
export function exigirDesdeQueCabe(fecha: string, reabiertoEl: string | null): void {
  if (reabiertoEl === null || fecha >= reabiertoEl) return;
  const mensaje = `El saldo de este documento se reabrió el ${legible(reabiertoEl)}. Use esa fecha o una posterior.`;
  throw new FechaDeAplicacionInvalida(reabiertoEl, null, mensaje);
}

/** El cobro no se rechaza: conserva su fecha y se aplica desde que cabe. */
export const avisoDeReapertura = (reabiertoEl: string): string =>
  `El saldo de este documento se reabrió el ${legible(reabiertoEl)}. El cobro conserva su fecha y se aplica desde ese día; antes sale como saldo a favor.`;

/** Lo que se dice antes de guardar cuando lo que reabre el saldo es una recuperación posterior al pago. */
export const avisoDeRecuperacionPosterior = (cobrado: string, recuperado: string): string =>
  `El cliente pagó el ${legible(cobrado)} y la recuperación tiene fecha ${legible(recuperado)}. Si corresponde, anule la recuperación y regístrela con la fecha del pago.`;

/** La empresa pide no registrar cobros con fecha anterior al día en que se reabrió el saldo. */
export class CobroAntesDeLaReapertura extends ReglaDeNegocioInfringida {
  readonly codigo = 'cobro_antes_de_la_reapertura';

  constructor(reabiertoEl: string) {
    super(
      `El saldo de este documento se reabrió el ${legible(reabiertoEl)} y su empresa no admite cobros con una fecha anterior.`,
      { campo: 'fecha' },
    );
  }
}
