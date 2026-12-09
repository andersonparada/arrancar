import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Destino } from '../../../dominio/destino.js';
import type { ConsultasDestinos } from '../../puertos/consultas-destinos.js';
import type { RepositorioDestinos } from '../../puertos/repositorio-destinos.js';

/** Lo que usan los casos de uso de los destinos. */
export interface DependenciasDeDestinos {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDestinos;
  consultas: ConsultasDestinos;
  auditoria: Auditoria;
}

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function destinoExistente(repositorio: RepositorioDestinos, id: string): Promise<Destino> {
  const destino = await repositorio.buscar(Identificador.desde(id));
  if (!destino) throw new RecursoNoEncontrado('El destino');
  return destino;
}
