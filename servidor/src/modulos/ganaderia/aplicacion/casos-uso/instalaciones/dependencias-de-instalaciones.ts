import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Instalacion } from '../../../dominio/instalacion.js';
import type { ConsultasInstalaciones } from '../../puertos/consultas-instalaciones.js';
import type { LocalidadesVisibles } from '../../puertos/referencias-de-establecimientos.js';
import type { RepositorioInstalaciones } from '../../puertos/repositorio-instalaciones.js';

/** Lo que usan los casos de uso de las instalaciones. */
export interface DependenciasDeInstalaciones {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioInstalaciones;
  consultas: ConsultasInstalaciones;
  auditoria: Auditoria;
  localidades: LocalidadesVisibles;
}

export const RECURSO_DE_INSTALACIONES = 'ganaderia.instalaciones';

/** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
export async function instalacionExistente(
  repositorio: Pick<RepositorioInstalaciones, 'buscar'>,
  id: string,
): Promise<Instalacion> {
  const instalacion = await repositorio.buscar(Identificador.desde(id));
  if (!instalacion) throw new RecursoNoEncontrado('La instalación');
  return instalacion;
}
