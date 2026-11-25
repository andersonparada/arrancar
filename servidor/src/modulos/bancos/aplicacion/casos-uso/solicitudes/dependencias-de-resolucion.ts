import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { Solicitud } from '../../../dominio/solicitud.js';
import type { ConsultasMovimientos } from '../../puertos/consultas-movimientos.js';
import type { ConsultasTransferencias } from '../../puertos/consultas-transferencias.js';
import type { ConsultasDeSolicitudes, RepositorioDeSolicitudes } from '../../puertos/repositorio-de-solicitudes.js';
import type { RepositorioMovimientos } from '../../puertos/repositorio-movimientos.js';
import type { RepositorioTransferencias } from '../../puertos/repositorio-transferencias.js';
import type { EjecutorDeSolicitud } from './ejecutor-de-solicitud.js';

/** Lo que usan aprobar, rechazar y cancelar una solicitud. */
export interface DependenciasDeResolucion {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeSolicitudes;
  consultas: ConsultasDeSolicitudes;
  auditoria: Auditoria;
  reloj: Reloj;
  ejecutor: Pick<EjecutorDeSolicitud, 'ejecutar'>;
}

/** Lo que usa registrar la referencia del banco: la solicitud y lo que nació de aprobarla. */
export interface DependenciasDeReferencia {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeSolicitudes;
  consultas: ConsultasDeSolicitudes;
  auditoria: Auditoria;
  repositorioMovimientos: RepositorioMovimientos;
  consultasMovimientos: Pick<ConsultasMovimientos, 'obtener'>;
  repositorioTransferencias: RepositorioTransferencias;
  consultasTransferencias: Pick<ConsultasTransferencias, 'obtener'>;
}

/**
 * La solicitud, bloqueada hasta el fin de la transacción.
 * @throws RecursoNoEncontrado si no existe o no es de la empresa.
 */
export async function solicitudBloqueada(repositorio: RepositorioDeSolicitudes, id: string): Promise<Solicitud> {
  const solicitud = await repositorio.bloquear(id);
  if (!solicitud) throw new RecursoNoEncontrado('La solicitud');
  return solicitud;
}
