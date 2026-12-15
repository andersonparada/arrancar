import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { repartirProduccionesEsperadas } from '../../../dominio/reparto-de-producciones-esperadas.js';
import type { DependenciasDeDivisiones } from './dependencias-de-divisiones.js';
import type { PlanDeDivision } from './planear-division.js';

interface Reparto {
  origen: Ciclo;
  nuevo: Ciclo;
  plan: PlanDeDivision;
}

/**
 * La producción esperada de cada coproducto del origen se reparte entre los dos ciclos en la proporción del área que pasa:
 * el origen conserva el resto y el ciclo nuevo recibe su parte. Así ninguno cuenta de más ni se queda sin esperada (la
 * del principal la escribe quien divide). Sin anotación en el origen no hay nada que repartir.
 */
export async function repartirProduccionesEsperadasDeLaDivision(
  { produccionesEsperadas }: Pick<DependenciasDeDivisiones, 'produccionesEsperadas'>,
  operador: Operador,
  { origen, nuevo, plan }: Reparto,
): Promise<void> {
  const delOrigen = await produccionesEsperadas.consultas.listar(origen.id.valor);
  if (delOrigen.length === 0) return;
  const repartidas = repartirProduccionesEsperadas(delOrigen, plan.parcelas);
  const localidadId = origen.instantanea().localidadId;
  await produccionesEsperadas.repositorio.reemplazar(
    { id: origen.id.valor, empresaId: operador.empresaId, localidadId },
    repartidas.origen,
  );
  await produccionesEsperadas.repositorio.reemplazar(
    { id: nuevo.id.valor, empresaId: operador.empresaId, localidadId },
    repartidas.nuevo,
  );
}
