import { MONEDA_BASE } from './moneda.js';

/** El aviso (U-9 del dictamen de Multimoneda) de un saldo inicial en moneda extranjera cuyo corte no es fin de mes. */
export const AVISO_DE_CORTE_QUE_NO_ES_FIN_DE_MES =
  'El corte no es fin de mes: los libros anteriores probablemente están a otro tipo; la diferencia es diferencial ' +
  'cambiario del sistema anterior y la registra su contador en la apertura.';

/** El día siguiente de `AAAA-MM-DD` cae en otro mes: la fecha es el último día de su mes. */
export function esFinDeMes(fecha: string): boolean {
  const siguiente = new Date(`${fecha}T00:00:00Z`);
  siguiente.setUTCDate(siguiente.getUTCDate() + 1);
  return siguiente.getUTCDate() === 1;
}

/**
 * El aviso que no bloquea de un saldo inicial en moneda extranjera cuyo corte (el día anterior a la fecha de inicio) no
 * es fin de mes; `null` si el saldo es en quetzales o el corte es fin de mes.
 */
export function avisoDeCorteQueNoEsFinDeMes(datos: { moneda: string; corte: string }): string | null {
  if (datos.moneda === MONEDA_BASE || esFinDeMes(datos.corte)) return null;
  return AVISO_DE_CORTE_QUE_NO_ES_FIN_DE_MES;
}
