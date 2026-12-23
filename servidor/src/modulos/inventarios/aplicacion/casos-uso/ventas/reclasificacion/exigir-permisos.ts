import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { FaltaPermisoParaReclasificar } from '../../../../dominio/errores-de-reclasificacion.js';
import type { DatosDeReclasificacion, DependenciasDeReclasificacion } from './dependencias.js';

/**
 * Inventarios es el dueño y lo comprueba aquí: `aprobado_por` afirma que esa persona podía aprobar. No se consulta la
 * política de aprobación ni la segregación: en este flujo manda quien autorizó la anulación (VJ-P12).
 * @throws FaltaPermisoParaReclasificar
 */
export async function exigirPermisos(
  { permisos }: DependenciasDeReclasificacion,
  operador: Operador,
  { autorizadoPor, hecho }: DatosDeReclasificacion,
): Promise<void> {
  const autorizador = { ...operador, usuarioId: autorizadoPor };
  if (hecho.tipo === 'merma') {
    const puede = await permisos.tiene(autorizador, 'inventarios.ajustes.aprobar');
    if (!puede) throw new FaltaPermisoParaReclasificar('inventarios.ajustes.aprobar');
    return;
  }
  const permiso = 'inventarios.salidas-especiales.crear';
  const puede = (await permisos.tiene(operador, permiso)) || (await permisos.tiene(autorizador, permiso));
  if (!puede) throw new FaltaPermisoParaReclasificar(permiso);
}
