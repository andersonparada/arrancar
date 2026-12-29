import { DiaComunNoSeResuelveAsi } from '../../../dominio/dias-comunes-en-descanso.js';
import type {
  ConsultasDeDiasComunes,
  DiaComunAnulado,
  ReemplazoDelRecargo,
} from '../../puertos/puertos-de-dias-comunes.js';
import type { RecargoEnDiaComun } from '../../recargos-en-dia-comun.js';

/** Lo que hay que restituir al quitar el recargo de una persona en una fecha. */
export interface LoReemplazado {
  /** Lo que el recargo anuló; vacío si se escribió a mano. */
  comunes: DiaComunAnulado[];
  /** Sus ids, para que el recargo que quede en un medio asueto los siga recordando. */
  idsAnulados: string[];
  /** La mañana que el botón agregó, que se quita al restituir. */
  mananas: string[];
}

/**
 * Lo que guardaron los recargos de la persona: nunca se adivina por la hora de la anulación (QA-17).
 * @throws DiaComunNoSeResuelveAsi si no se guardó o si además hay algo que el botón no puso.
 */
export async function loReemplazado(
  consultas: Pick<ConsultasDeDiasComunes, 'reemplazos' | 'anulados'>,
  recargo: RecargoEnDiaComun,
): Promise<LoReemplazado> {
  const registros = await consultas.reemplazos(recargo.anotado.map(({ novedadId }) => novedadId));
  const { idsAnulados, mananas } = juntar(registros, recargo);
  const comunes = idsAnulados.length === 0 ? [] : await consultas.anulados(idsAnulados);
  return { comunes, idsAnulados, mananas };
}

function juntar(registros: ReemplazoDelRecargo[], recargo: RecargoEnDiaComun) {
  const quien = `${recargo.nombre} del ${recargo.fecha.split('-').reverse().join('/')}`;
  if (registros.some(({ comunesAnuladas }) => comunesAnuladas === null)) {
    throw new DiaComunNoSeResuelveAsi(
      `El recargo de ${quien} se anotó antes de que se guardara qué día común reemplazaba: anule sus horas en «Novedades» y anote allí lo que trabajó ese día.`,
    );
  }
  const mananas = registros.flatMap(({ mananaAgregadaId }) => mananaAgregadaId ?? []);
  const idsAnulados = registros
    .flatMap(({ comunesAnuladas }) => comunesAnuladas ?? [])
    .filter((id) => !mananas.includes(id));
  const aMano = registros.some(({ comunesAnuladas }) => comunesAnuladas?.length === 0);
  const ajeno = recargo.comunes.some(({ novedadId }) => !mananas.includes(novedadId));
  if (idsAnulados.length > 0 && (aMano || ajeno)) {
    throw new DiaComunNoSeResuelveAsi(
      `El recargo de ${quien} no es lo único anotado después de «Pagar con recargo»: anule sus horas en «Novedades» y deje anotado solo lo que trabajó.`,
    );
  }
  return { idsAnulados, mananas };
}
