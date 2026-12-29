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
 * @throws DiaComunNoSeResuelveAsi si no se guardó, si además hay algo que el botón no puso o si ya no está la mañana que puso.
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
  if (idsAnulados.length > 0) exigirSoloLoDelBoton(registros, recargo, quien);
  return { idsAnulados, mananas };
}

/** Restituir pagaría de más si hay algo que el botón no puso, o si la mañana que puso se anuló a mano o con «No trabajó». */
function exigirSoloLoDelBoton(registros: ReemplazoDelRecargo[], recargo: RecargoEnDiaComun, quien: string): void {
  const mananas = registros.flatMap(({ mananaAgregadaId }) => mananaAgregadaId ?? []);
  const vigentes = recargo.comunes.map(({ novedadId }) => novedadId);
  if (mananas.some((id) => !vigentes.includes(id))) {
    throw new DiaComunNoSeResuelveAsi(
      `La mañana que «Pagar con recargo» le anotó a ${quien} ya no está: anule sus horas en «Novedades» y anote allí lo que trabajó ese día.`,
    );
  }
  const aMano = registros.some(({ comunesAnuladas }) => comunesAnuladas?.length === 0);
  if (aMano || vigentes.some((id) => !mananas.includes(id))) {
    throw new DiaComunNoSeResuelveAsi(
      `El recargo de ${quien} no es lo único anotado después de «Pagar con recargo»: anule sus horas en «Novedades» y deje anotado solo lo que trabajó.`,
    );
  }
}
