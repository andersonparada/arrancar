import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { GrupoDePago } from '../../../dominio/grupo-de-pago.js';
import type { ConsultasGruposDePago } from '../../puertos/consultas-grupos-de-pago.js';
import type { ConsultasDeAccesosAGrupos } from '../../puertos/asignaciones-de-grupos.js';
import type { RepositorioGruposDePago } from '../../puertos/repositorio-grupos-de-pago.js';

/** Lo que usan los casos de uso de los grupos de pago. */
export interface DependenciasDeGruposDePago {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioGruposDePago;
  consultas: ConsultasGruposDePago;
  auditoria: Auditoria;
  accesos: ConsultasDeAccesosAGrupos;
}

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function grupoDePagoExistente(repositorio: RepositorioGruposDePago, id: string): Promise<GrupoDePago> {
  const grupoDePago = await repositorio.buscar(Identificador.desde(id));
  if (!grupoDePago) throw new RecursoNoEncontrado('El grupo de pago');
  return grupoDePago;
}
