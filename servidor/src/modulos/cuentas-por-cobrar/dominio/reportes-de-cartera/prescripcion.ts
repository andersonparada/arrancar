import { sumarMeses } from '../vencimiento.js';

export const AYUDA_DE_PRESCRIPCION =
  'Es una alerta para consultar a su abogado, no una declaración de que la deuda prescribió. Arrancar no conoce las demandas notificadas ni los reconocimientos de deuda firmados, que también interrumpen el plazo.';

export const AVISO_DE_PRESCRIPCION = `Esta deuda podría estar prescrita si el cliente lo alega. ${AYUDA_DE_PRESCRIPCION}`;

export interface DatosDePrescripcion {
  fechaEmision: string;
  vencimiento: string | null;
  ultimoAbono: string | null;
  corte: string;
  anios: number;
}

/**
 * Se cuenta por cargo, desde su vencimiento o la fecha del último recibo con dinero del cliente, lo que sea posterior
 * (§6.5 de Ventas y cobros). Solo avisa: nunca cancela el saldo.
 */
export function podriaEstarPrescrita({ fechaEmision, vencimiento, ultimoAbono, corte, anios }: DatosDePrescripcion) {
  const exigible = vencimiento ?? fechaEmision;
  const desde = ultimoAbono !== null && ultimoAbono > exigible ? ultimoAbono : exigible;
  return sumarMeses(desde, anios * 12) <= corte;
}
