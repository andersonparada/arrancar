import type { FastifyRequest } from 'fastify';
import { PlantacionRequiereActivosFijos } from '../dominio/errores-de-cierres.js';

/**
 * Corta con `requiere_activos_fijos` si Activos fijos no está activo en la cuenta: la plantación productiva se deprecia
 * allá, así que pasarla a producción, deshacerlo o retirarla lo necesita (CU-P3 = a). Va después del permiso.
 */
export async function exigirActivosFijosParaPlantaciones(solicitud: FastifyRequest): Promise<void> {
  if (!solicitud.contexto?.modulosActivos.has('activos-fijos')) throw new PlantacionRequiereActivosFijos();
}
