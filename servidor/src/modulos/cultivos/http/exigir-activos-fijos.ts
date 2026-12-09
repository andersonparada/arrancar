import type { FastifyRequest } from 'fastify';
import { RequiereActivosFijos } from '../dominio/errores-de-labores.js';
import type { LaborSolicitada } from './labores.esquemas-http.js';

/**
 * Corta el registro con `requiere_activos_fijos` si la labor trae una máquina y Activos fijos no está activo en la
 * cuenta (§9.1). Va después del permiso: quien no puede crear no se entera de qué módulos tiene la cuenta.
 */
export async function exigirActivosFijosSiHayMaquina(solicitud: FastifyRequest): Promise<void> {
  const { activoFijoId } = solicitud.body as Pick<LaborSolicitada, 'activoFijoId'>;
  if (activoFijoId && !solicitud.contexto?.modulosActivos.has('activos-fijos')) throw new RequiereActivosFijos();
}
