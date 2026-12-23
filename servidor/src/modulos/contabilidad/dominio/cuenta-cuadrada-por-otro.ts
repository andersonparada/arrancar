import type { RolDeCuenta } from '../../core/contratos/contabilidad.contratos.js';
import { EnlaceInvalido } from './errores.js';
import { DEFINICIONES_DE_ROLES } from './roles-de-enlace.js';

const MANUALES: RolDeCuenta = 'costos_manuales_de_activos';

/** Los roles cuya cuenta cuadra contra un auxiliar (o contra la puente) otro módulo. */
const laCuadraOtro = (rol: RolDeCuenta): boolean =>
  rol === 'puente_compras_de_activos' || DEFINICIONES_DE_ROLES[rol].esDeAuxiliar === true;

/**
 * Un costo de activo sin factura no puede abonar una cuenta que otro módulo cuadra (CT-ORI-g): la descuadraría. Vale en
 * los dos sentidos; la regla mira los roles que ya usan la cuenta.
 * @throws EnlaceInvalido
 */
export function exigirCuentaAparte(rol: RolDeCuenta, rolesDeLaCuenta: readonly RolDeCuenta[]): void {
  const choca =
    rol === MANUALES ? rolesDeLaCuenta.some(laCuadraOtro) : laCuadraOtro(rol) && rolesDeLaCuenta.includes(MANUALES);
  if (!choca) return;
  throw new EnlaceInvalido(
    'Esta cuenta la cuadra otro módulo. Use una cuenta aparte, por ejemplo «Proveedores del exterior por importaciones».',
    'cuentaId',
  );
}
