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

/**
 * Si lo que se anula se registró tarde y el contador nunca lo puso en su partida: armar otra vez anuló la partida de su
 * alta y entre eso y la anulación del documento no hubo ningún armado, que es cuando él la agrega a la suya. Solo cuenta
 * con la anulación anterior al armado vigente; la de después se asienta como siempre (CT-ORI-p).
 */
export function registradoTarde(
  partidaDelAltaAnuladaEn: Date | null,
  anulacion: Pick<EventoParaRegla, 'ocurridoEn' | 'aperturaVista'>,
  contexto: Pick<ContextoDeReglas, 'aperturaArmadaEn' | 'armadosDeLaApertura'>,
): boolean {
  if (!partidaDelAltaAnuladaEn || despuesDeArmar(anulacion, contexto)) return false;
  const { armadosDeLaApertura = [] } = contexto;
  return !armadosDeLaApertura.some((armado) => armado >= partidaDelAltaAnuladaEn && armado <= anulacion.ocurridoEn);
}
