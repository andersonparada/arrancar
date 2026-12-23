import type { AvisoDeCierre } from '../../dto/cierre.dto.js';
import type { ConsultasParaCerrar } from '../../puertos/cierres.js';

/**
 * Al reabrir, avisa de las cosechas anotadas tras el cierre (rastrojo, descarte…): quedan fuera del costo del ciclo aunque
 * se vuelva a cerrar (NIIF para las Pymes 10.7 y 13.10). Solo lleva la cantidad, nunca montos.
 * @returns el aviso `cosechas_tras_cierre_fuera_del_costo`, o nada si no hay de esas cosechas.
 */
export async function avisoDeCosechasTrasElCierre(
  costos: Pick<ConsultasParaCerrar, 'cosechasRecibidasTrasElCierre'>,
  cicloId: string,
): Promise<AvisoDeCierre[]> {
  const cuantas = await costos.cosechasRecibidasTrasElCierre(cicloId);
  if (cuantas === 0) return [];
  const anotadas = cuantas === 1 ? '1 cosecha anotada' : `${cuantas} cosechas anotadas`;
  return [
    {
      codigo: 'cosechas_tras_cierre_fuera_del_costo',
      mensaje: `Este ciclo tiene ${anotadas} después del cierre (subproductos, descarte…). Quedan fuera del costo del ciclo. Si quiere incluirlas, anúlelas y vuelva a anotarlas con el ciclo abierto.`,
    },
  ];
}
