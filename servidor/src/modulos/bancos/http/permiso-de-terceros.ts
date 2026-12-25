import type { FastifyRequest } from 'fastify';
import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';

type CuerpoConTercero = { terceroId?: string | null; asignaciones?: ReadonlyArray<{ terceroId: string | null }> };

/**
 * Indicar un cliente, proveedor u otro pide `terceros.ver`, que solo existe con ese módulo activo. Quitarlo o no
 * mandarlo, no.
 */
export async function exigirVerTercerosSiSeIndica(solicitud: FastifyRequest): Promise<void> {
  const { terceroId, asignaciones = [] } = (solicitud.body ?? {}) as CuerpoConTercero;
  const indica = Boolean(terceroId) || asignaciones.some((asignacion) => asignacion.terceroId !== null);
  if (indica && !contextoDe(solicitud).permisos.has('terceros.ver')) throw new AccesoDenegado();
}
