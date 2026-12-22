import type { Cuenta } from '../servicios/cuentas.api';
import type { CuentasDeLlave, RolDeEnlace } from '../servicios/enlaces.api';
import { nombreDeRubro } from './rubros';

const RUBROS_DE_INGRESOS = ['ingresos_ordinarios', 'otros_ingresos', 'ingresos_financieros'];

/** Lo que admite la fila: lo propio de su llave, si el servidor lo trae; si no, lo del rol. */
export function cuentasDeLaLlave(rol: RolDeEnlace, llave: string | null): CuentasDeLlave {
  const propia = llave === null ? undefined : rol.cuentasPorLlave?.[llave];
  return propia ?? { soloRubros: rol.soloRubros, sinIngresos: false };
}

const esDeIngresos = ({ tipo, naturaleza, rubro }: Cuenta): boolean =>
  (tipo === 'resultados' && naturaleza === 'acreedora') || (rubro !== null && RUBROS_DE_INGRESOS.includes(rubro));

/** Las cuentas que se ofrecen en la fila, para no dejar elegir una que el servidor va a rechazar. */
export function cuentasDeLaFila(rol: RolDeEnlace, llave: string | null, cuentas: Cuenta[]): Cuenta[] {
  const { soloRubros, sinIngresos } = cuentasDeLaLlave(rol, llave);
  return cuentas.filter(
    (cuenta) =>
      (!soloRubros || (cuenta.rubro !== null && soloRubros.includes(cuenta.rubro))) &&
      !(sinIngresos && esDeIngresos(cuenta)),
  );
}

/** «Solo cuentas de: Inventarios, Otros activos.», o `null` si la fila admite cualquiera. */
export function textoDeCuentasAdmitidas(rol: RolDeEnlace, llave: string | null): string | null {
  const { soloRubros, sinIngresos } = cuentasDeLaLlave(rol, llave);
  if (soloRubros) {
    const nombres = soloRubros.map(nombreDeRubro).sort((a, b) => a.localeCompare(b, 'es'));
    return `Solo cuentas de: ${nombres.join(', ')}.`;
  }
  return sinIngresos ? 'No admite cuentas de ingresos.' : null;
}
