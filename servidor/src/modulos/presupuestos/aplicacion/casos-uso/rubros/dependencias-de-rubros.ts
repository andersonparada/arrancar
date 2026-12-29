import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Rubro } from '../../../dominio/rubro.js';
import type { ConsultasRubros } from '../../puertos/consultas-rubros.js';
import type { RepositorioRubros } from '../../puertos/repositorio-rubros.js';

/** Lo que usan los casos de uso de los rubros. */
export interface DependenciasDeRubros {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioRubros;
  consultas: ConsultasRubros;
  auditoria: Auditoria;
}

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function rubroExistente(repositorio: RepositorioRubros, id: string): Promise<Rubro> {
  const rubro = await repositorio.buscar(Identificador.desde(id));
  if (!rubro) throw new RecursoNoEncontrado('El rubro');
  return rubro;
}

/** Igual, con candado, para quien lo va a cambiar. @throws RecursoNoEncontrado. */
export async function rubroBloqueado(repositorio: RepositorioRubros, id: string): Promise<Rubro> {
  const rubro = await repositorio.bloquear(Identificador.desde(id));
  if (!rubro) throw new RecursoNoEncontrado('El rubro');
  return rubro;
}
