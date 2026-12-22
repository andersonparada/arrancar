import type { Ciclo } from '../../../dominio/ciclo.js';
import type { AvisoDeCierre } from '../../dto/cierre.dto.js';
import type { RepartosSinElCiclo } from '../../puertos/repartos.js';

const mesLegible = (mes: string): string => `${mes.slice(5, 7)}/${mes.slice(0, 4)}`;

/**
 * Al reabrir una formación (perdida o con el inicio de producción anulado), avisa de los repartos de la bolsa hechos desde
 * la fecha del cierre que no la incluyeron: no se rehacen solos porque otros ciclos pueden estar cerrados.
 * @returns el aviso `repartos_sin_la_plantacion`, o nada si todos la incluyeron.
 */
export async function avisoDeRepartosSinLaPlantacion(
  repartos: RepartosSinElCiclo,
  entrada: { ciclo: Ciclo; desde: string; hasta: string },
): Promise<AvisoDeCierre[]> {
  const { id, localidadId } = entrada.ciclo.instantanea();
  const meses = await repartos.mesesSinElCiclo({
    ...{ localidadId, cicloId: id.valor },
    ...{ desde: entrada.desde, hasta: entrada.hasta },
  });
  if (meses.length === 0) return [];
  const rango = `${mesLegible(meses[0]!)} a ${mesLegible(meses[meses.length - 1]!)}`;
  return [
    {
      codigo: 'repartos_sin_la_plantacion',
      mensaje: `Los repartos de ${rango} no incluyeron esta plantación; anúlelos y vuelva a repartir si corresponde.`,
    },
  ];
}
