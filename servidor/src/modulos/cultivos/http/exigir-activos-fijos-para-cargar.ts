import type { FastifyRequest } from 'fastify';
import { RequiereActivosFijos } from '../dominio/errores-de-labores.js';

/**
 * Corta con `requiere_activos_fijos` si Activos fijos no está activo en la cuenta: la depreciación que se carga la
 * calcula ese módulo (§9.1). Va después del permiso: quien no puede no se entera de qué módulos tiene la cuenta.
 */
export async function exigirActivosFijosParaCargar(solicitud: FastifyRequest): Promise<void> {
  if (!solicitud.contexto?.modulosActivos.has('activos-fijos')) throw new RequiereActivosFijos();
}
