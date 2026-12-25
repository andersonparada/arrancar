import type { LineaDeCostoDePlanilla } from '../../../../core/contratos/cultivos.contratos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { lineasDeCostoDePlanilla, netoDe } from '../../../dominio/costo-de-planilla.js';
import type { CostoDePlanillaNuevo } from '../../puertos/costos-de-planilla.js';

/** Lo que se informa a Contabilidad de unas filas: cada siembra con su cultivo y su clase; lo común, a la bolsa. */
export function lineasDe(
  cargos: ReadonlyArray<{ costo: CostoDePlanillaNuevo }>,
  ciclos: Map<string, Ciclo>,
): LineaDeCostoDePlanilla[] {
  return lineasDeCostoDePlanilla(
    cargos.map(({ costo }) => {
      const ciclo = costo.cicloId === null ? null : ciclos.get(costo.cicloId)!.instantanea();
      return {
        localidadId: costo.localidadId,
        cultivoId: ciclo?.cultivoId ?? null,
        claseDeCiclo: ciclo?.clase ?? null,
        aBolsa: ciclo === null,
        aVariacion: costo.tratamiento === 'a_variacion',
        montoCentavos: netoDe(costo),
      };
    }),
  );
}
