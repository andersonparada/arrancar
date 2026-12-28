import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { LineaPedida } from '../../../dominio/calculo-de-lineas.js';
import { tienePermiso } from '../../tiene-permiso.js';

export const PERMISO_ESCRIBIR_PRECIO = 'cuentas-por-cobrar.ventas.escribir-precio';

export const puedeEscribirPrecio = (asignaciones: AsignacionesDelUsuario): boolean =>
  tienePermiso(asignaciones, PERMISO_ESCRIBIR_PRECIO);

/**
 * Para quien no tiene ya los permisos a mano: se leen (fuera de la transacción) solo si alguna línea trae precio.
 */
export async function escribePrecioEn(
  permisos: PermisosDeUsuario,
  operador: Operador,
  lineas: readonly LineaPedida[],
): Promise<boolean> {
  if (!lineas.some((linea) => linea.precioAlVender)) return false;
  return puedeEscribirPrecio(await permisos.enCuenta(operador.usuarioId, operador.cuentaId));
}
