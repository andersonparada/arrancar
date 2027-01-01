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

/** El alta de lo que se anula: cuándo ocurrió y cuándo armar otra vez anuló su partida (`null` si nunca tuvo). */
export interface AltaDeLoAnulado {
  ocurridoEn: Date;
  partidaAnuladaEn: Date | null;
}

/**
 * Si lo que se anula se registró tarde y el contador nunca lo puso en su partida: desde que dejó de tenerla no hubo
 * ningún armado hasta la anulación del documento, que es cuando él la agrega a la suya. Sin partida anulada se cuenta
 * desde el alta, y solo si ya había un armado anterior (la que se registró con la carga reabierta). Solo vale con la
 * anulación anterior al armado vigente; la de después se asienta como siempre (CT-ORI-p).
 */
export function registradoTarde(
  { ocurridoEn, partidaAnuladaEn }: AltaDeLoAnulado,
  anulacion: Pick<EventoParaRegla, 'ocurridoEn' | 'aperturaVista'>,
  contexto: Pick<ContextoDeReglas, 'aperturaArmadaEn' | 'armadosDeLaApertura'>,
): boolean {
  if (despuesDeArmar(anulacion, contexto)) return false;
  const { armadosDeLaApertura = [] } = contexto;
  const yaSeHabiaArmado = armadosDeLaApertura.some((armado) => armado < ocurridoEn);
  const desde = partidaAnuladaEn ?? (yaSeHabiaArmado ? ocurridoEn : null);
  if (!desde) return false;
  return !armadosDeLaApertura.some((armado) => armado >= desde && armado <= anulacion.ocurridoEn);
}
