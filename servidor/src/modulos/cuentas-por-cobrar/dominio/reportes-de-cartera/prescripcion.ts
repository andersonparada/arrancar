import { sumarMeses } from '../vencimiento.js';

export const AVISO_DE_PRESCRIPCION = 'Esta deuda podría estar prescrita si el cliente lo alega.';

export interface DatosDePrescripcion {
  fechaEmision: string;
  vencimiento: string | null;
  ultimoAbono: string | null;
  corte: string;
  anios: number;
}

/**
 * Se cuenta por cargo, desde su vencimiento o su último abono, lo que sea posterior (§6.5 de Ventas y cobros). Solo
 * avisa: nunca cancela el saldo.
 */
export function podriaEstarPrescrita({ fechaEmision, vencimiento, ultimoAbono, corte, anios }: DatosDePrescripcion) {
  const exigible = vencimiento ?? fechaEmision;
  const desde = ultimoAbono !== null && ultimoAbono > exigible ? ultimoAbono : exigible;
  return sumarMeses(desde, anios * 12) <= corte;
}
