import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { ConceptoDeCaja } from '../../../dominio/concepto-de-caja.js';
import type { ConsultasConceptosDeCaja } from '../../puertos/consultas-conceptos-de-caja.js';
import type { RepositorioConceptosDeCaja } from '../../puertos/repositorio-conceptos-de-caja.js';

/** Lo que usan los casos de uso de los conceptos de caja. */
export interface DependenciasDeConceptosDeCaja {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioConceptosDeCaja;
  consultas: ConsultasConceptosDeCaja;
  auditoria: Auditoria;
}

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function conceptoDeCajaExistente(
  repositorio: RepositorioConceptosDeCaja,
  id: string,
): Promise<ConceptoDeCaja> {
  const conceptoDeCaja = await repositorio.buscar(Identificador.desde(id));
  if (!conceptoDeCaja) throw new RecursoNoEncontrado('El concepto de caja');
  return conceptoDeCaja;
}
