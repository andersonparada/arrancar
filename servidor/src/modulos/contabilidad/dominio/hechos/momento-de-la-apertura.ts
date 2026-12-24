import type { ContextoDeReglas, EventoParaRegla } from './plan-de-hecho.js';

/**
 * Si algo pasó después de armar la apertura, que por eso no lo trae: ocurrió desde esa hora o se procesó en línea con
 * esta misma apertura ya armada (quien esperó el candado mientras otro armaba fijó su hora antes). Al rearmar cambia la
 * hora, lo visto deja de coincidir y vuelve a mandar la hora.
 */
export function despuesDeArmar(
  { ocurridoEn, aperturaVista }: Pick<EventoParaRegla, 'ocurridoEn' | 'aperturaVista'>,
  { aperturaArmadaEn }: Pick<ContextoDeReglas, 'aperturaArmadaEn'>,
): boolean {
  if (!aperturaArmadaEn) return false;
  return ocurridoEn >= aperturaArmadaEn || aperturaVista?.getTime() === aperturaArmadaEn.getTime();
}
