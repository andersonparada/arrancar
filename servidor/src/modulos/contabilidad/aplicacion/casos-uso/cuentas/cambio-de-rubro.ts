import type { Cuenta } from '../../../dominio/cuenta.js';
import { Enlace } from '../../../dominio/enlace.js';
import { CuentaConRubroFijo } from '../../../dominio/errores.js';
import type { RepositorioCuentas } from '../../puertos/repositorio-cuentas.js';

/**
 * El patrimonio se calcula por rubro: no cambia si un enlace pide el suyo o la cuenta tiene partidas en un mes cerrado.
 * @throws CuentaConRubroFijo en esos dos casos.
 */
export async function exigirRubroCambiable(repositorio: RepositorioCuentas, cuenta: Cuenta): Promise<void> {
  const roles = await repositorio.rolesEnlazados(cuenta.id);
  if (roles.some(({ rol, llave }) => Enlace.pideRubro(rol, llave)))
    throw new CuentaConRubroFijo('La cuenta está enlazada a un rol que pide su rubro: quite el enlace para cambiarlo.');
  if (await repositorio.tieneLineasEnPeriodoNoAbierto(cuenta.id))
    throw new CuentaConRubroFijo('La cuenta tiene partidas en un mes cerrado: su rubro ya no se cambia.');
}
