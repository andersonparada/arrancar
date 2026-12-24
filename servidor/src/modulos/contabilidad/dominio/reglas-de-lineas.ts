import type { Cuenta } from './cuenta.js';
import { CuentaInactiva, CuentaNoEsDeDetalle, type UsoDeCuenta } from './errores.js';
import { CuentaDeControlSinPermiso, LineaSinAuxiliar, PartidaInvalida } from './errores-de-partida.js';
import type { LineaDePartida } from './linea-de-partida.js';

/** Qué le permite a quien escribe su acceso: mover a mano las cuentas de control. */
export interface PermisosDeLineas {
  enCuentasDeControl: boolean;
}

/** La cuenta que usa cada línea, o error si no existe. */
function cuentaDe(linea: LineaDePartida, cuentas: ReadonlyMap<string, Cuenta>): Cuenta {
  const cuenta = cuentas.get(linea.cuentaId);
  if (!cuenta) throw new PartidaInvalida(`La cuenta de la línea ${linea.numero} no existe.`);
  return cuenta;
}

/** Una línea solo se escribe en una cuenta de detalle y activa. */
function exigirCuentaDeMovimientos(cuenta: Cuenta, uso: UsoDeCuenta): void {
  if (!cuenta.esDeDetalle)
    throw new CuentaNoEsDeDetalle(`La cuenta ${cuenta.codigo} no es de detalle: elija una cuenta inferior.`);
  if (!cuenta.activo) throw new CuentaInactiva({ codigo: cuenta.codigo, nombre: cuenta.instantanea().nombre }, uso);
}

/** @throws PartidaInvalida, CuentaNoEsDeDetalle o CuentaInactiva si alguna línea usa una cuenta que no recibe movimientos. */
export function exigirCuentasDeMovimientos(
  lineas: readonly LineaDePartida[],
  cuentas: ReadonlyMap<string, Cuenta>,
  uso: UsoDeCuenta,
): void {
  for (const linea of lineas) exigirCuentaDeMovimientos(cuentaDe(linea, cuentas), uso);
}

/** Los auxiliares que pide la cuenta: el tercero, y la localidad o el departamento (centro de costo). */
function exigirAuxiliares(linea: LineaDePartida, cuenta: Cuenta): void {
  const { pideTercero, pideCentroDeCosto } = cuenta.instantanea();
  if (pideTercero && !linea.terceroId) {
    throw new LineaSinAuxiliar(`La línea ${linea.numero} (${cuenta.codigo}) pide un tercero.`);
  }
  if (pideCentroDeCosto && !linea.localidadId && !linea.departamentoId) {
    throw new LineaSinAuxiliar(`La línea ${linea.numero} (${cuenta.codigo}) pide una localidad o un departamento.`);
  }
}

/**
 * Revisa las cuentas de las líneas de una partida escrita a mano: de detalle y activas, con los auxiliares que cada una
 * pida, y las de control solo con permiso. Devuelve si la partida mueve alguna cuenta de control (es «conciliatoria»).
 */
export function revisarLineasEscritas(
  lineas: readonly LineaDePartida[],
  cuentas: ReadonlyMap<string, Cuenta>,
  permisos: PermisosDeLineas,
): boolean {
  let esConciliatoria = false;
  for (const linea of lineas) {
    const cuenta = cuentaDe(linea, cuentas);
    exigirCuentaDeMovimientos(cuenta, 'escrita');
    exigirAuxiliares(linea, cuenta);
    if (!cuenta.instantanea().esDeControl) continue;
    if (!permisos.enCuentasDeControl) throw new CuentaDeControlSinPermiso(cuenta.codigo);
    esConciliatoria = true;
  }
  return esConciliatoria;
}
