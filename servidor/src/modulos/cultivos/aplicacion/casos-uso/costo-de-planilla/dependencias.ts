import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { CostosDePlanilla } from '../../puertos/costos-de-planilla.js';
import type { AuxiliarDeCostos } from '../../puertos/labores.js';
import type { RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';
import type { BolsaDeLaLocalidad } from '../../puertos/repartos.js';

export interface DependenciasDelCostoDePlanilla {
  costos: CostosDePlanilla;
  ciclos: RepositorioCiclos;
  auxiliar: AuxiliarDeCostos;
  bolsa: BolsaDeLaLocalidad;
  auditoria: Auditoria;
  publicadorDeEventos: PublicadorEventos;
}

/**
 * Las siembras, con su fila bloqueada, abiertas o ya cerradas: una siembra cerrada no detiene la planilla. En orden de
 * id, para que dos planillas no se esperen en círculo.
 */
export async function siembrasTomadas(
  ciclos: RepositorioCiclos,
  cicloIds: readonly string[],
): Promise<Map<string, Ciclo>> {
  const tomadas = new Map<string, Ciclo>();
  for (const id of [...new Set(cicloIds)].sort()) {
    const ciclo = await ciclos.buscarBloqueando(Identificador.desde(id));
    if (ciclo) tomadas.set(id, ciclo);
  }
  return tomadas;
}
