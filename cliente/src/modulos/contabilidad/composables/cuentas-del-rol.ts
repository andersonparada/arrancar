import type { Cuenta } from '../servicios/cuentas.api';
import type { CuentasDeLlave, RolDeEnlace } from '../servicios/enlaces.api';
import { nombreDeRubro } from './rubros';

const RUBROS_DE_INGRESOS = ['ingresos_ordinarios', 'otros_ingresos', 'ingresos_financieros'];

/** Lo que admite la fila: lo propio de su llave, si el servidor lo trae; si no, lo del rol. */
export function cuentasDeLaLlave(rol: RolDeEnlace, llave: string | null): CuentasDeLlave {
  const propia = llave === null ? undefined : rol.cuentasPorLlave?.[llave];
  const delRol = { soloRubros: rol.soloRubros, sinIngresos: rol.sinIngresos, soloIngresos: rol.soloIngresos };
  return propia ? { soloIngresos: rol.soloIngresos, ...propia } : delRol;
}

/** Por rubro de ingresos o, si no es un rol que decide por rubro (o la cuenta no lo tiene), por su naturaleza. */
function esDeIngresos({ tipo, naturaleza, rubro }: Cuenta, porRubro = false): boolean {
  if (rubro !== null && RUBROS_DE_INGRESOS.includes(rubro)) return true;
  return !(porRubro && rubro !== null) && tipo === 'resultados' && naturaleza === 'acreedora';
}

/** Las cuentas que se ofrecen en la fila, para no dejar elegir una que el servidor va a rechazar. */
export function cuentasDeLaFila(rol: RolDeEnlace, llave: string | null, cuentas: Cuenta[]): Cuenta[] {
  const { soloRubros, sinIngresos, soloIngresos } = cuentasDeLaLlave(rol, llave);
  return cuentas.filter(
    (cuenta) =>
      (!soloIngresos || (cuenta.tipo === 'resultados' && cuenta.naturaleza === 'acreedora')) &&
      (!soloRubros || (cuenta.rubro !== null && soloRubros.includes(cuenta.rubro))) &&
      !(sinIngresos && esDeIngresos(cuenta, rol.ingresosPorRubro)),
  );
}

/** «Solo cuentas de: Inventarios, Otros activos.», o `null` si la fila admite cualquiera. */
export function textoDeCuentasAdmitidas(rol: RolDeEnlace, llave: string | null): string | null {
  const { soloRubros, sinIngresos, soloIngresos } = cuentasDeLaLlave(rol, llave);
  if (soloIngresos) return 'Solo cuentas de ingresos.';
  if (soloRubros) {
    const admitidos = sinIngresos ? soloRubros.filter((rubro) => !RUBROS_DE_INGRESOS.includes(rubro)) : soloRubros;
    const nombres = admitidos.map(nombreDeRubro).sort((a, b) => a.localeCompare(b, 'es'));
    return `Solo cuentas de: ${nombres.join(', ')}.`;
  }
  return sinIngresos ? 'No admite cuentas de ingresos.' : null;
}
