import { unidadesSinSeparar } from '../dominio/asueto-a-destajo.js';
import { esDeDiaComun, hayQuePagarConRecargo, parteComun } from '../dominio/dias-comunes-en-descanso.js';
import type { NovedadDto } from './dto/novedad.dto.js';
import type { ConsultasDeNovedades, DescansosDeLaPersona } from './puertos/puertos-de-novedades.js';

const conBarras = (fecha: string): string => fecha.split('-').reverse().join('/');

/** Lo anotado como día común no lleva recargo: se guarda, y la planilla no se aprueba hasta resolverlo (BONI-1). */
const avisoDe = (fecha: string): string =>
  `El ${conBarras(fecha)} es de descanso o asueto y lo trabajado se paga además con 50 % más (Código de Trabajo, arts. 121 y 128). Quedó guardado: la planilla se calcula, pero no se aprueba hasta resolverlo allí.`;

/** El aviso de lo que impedirá aprobar de un destajo (PL-MED). */
const SIN_PRODUCCION =
  'Quedó guardado sin lo que produjo: se pagaría con la hora mínima. La planilla se calcula, pero no se aprueba hasta decir allí lo producido u otra labor por hora o por día.';
const SIN_SEPARAR =
  'Ese día es medio asueto: en la planilla diga cuántas unidades fueron de la tarde, que se pagan además con 50 % más. Sin eso no se aprueba.';

export interface ParaAvisar {
  descansos: Pick<DescansosDeLaPersona, 'descansoDe'>;
  consultas: Pick<ConsultasDeNovedades, 'condicionDeLaFecha'>;
  /** Las horas con recargo que se guardaron sin lo producido. */
  sinProducir: ReadonlySet<string>;
}

/** Marca lo que caerá en el descanso o asueto de su persona y habrá que resolver; no impide guardarlo. */
export async function avisarDiasEnDescanso(para: ParaAvisar, novedades: NovedadDto[]): Promise<NovedadDto[]> {
  const revisadas: NovedadDto[] = [];
  for (const novedad of novedades) {
    const aviso = await avisoDeLaNovedad(para, novedad);
    revisadas.push(aviso ? { ...novedad, aviso } : novedad);
  }
  return revisadas;
}

async function avisoDeLaNovedad(para: ParaAvisar, novedad: NovedadDto): Promise<string | null> {
  if (para.sinProducir.has(novedad.id)) {
    const condicion = await para.consultas.condicionDeLaFecha(novedad.trabajadorId, novedad.fecha);
    return condicion?.tipoDePago === 'destajo' ? SIN_PRODUCCION : null;
  }
  if (!esDeDiaComun(novedad.clase)) return null;
  const descanso = await para.descansos.descansoDe(novedad.trabajadorId, novedad.fecha);
  if (hayQuePagarConRecargo(descanso, parteComun([novedad], descanso))) return avisoDe(novedad.fecha);
  return unidadesSinSeparar([novedad], descanso).length > 0 ? SIN_SEPARAR : null;
}
