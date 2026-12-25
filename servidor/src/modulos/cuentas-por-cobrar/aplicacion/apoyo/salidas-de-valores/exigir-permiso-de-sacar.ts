import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import { operadorTienePermiso } from '../../exigir-permiso.js';

const PERMISO_DE_SACAR = 'cuentas-por-cobrar.salidas-de-valores.crear';
const SIN_PERMISO = 'Para pagar con el dinero guardado necesita además el permiso de registrar lo que sale de él.';

/** Las órdenes de otros módulos no pasan por las guardias de las rutas. @throws AccesoDenegado */
export async function exigirPermisoDeSacar(permisos: PermisosDeUsuario, operador: Operador): Promise<void> {
  if (!(await operadorTienePermiso(permisos, operador, PERMISO_DE_SACAR))) throw new AccesoDenegado(SIN_PERMISO);
}
