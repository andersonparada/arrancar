import type { CuentaDelBalance } from './balance-de-comprobacion.js';

/** Los códigos se comparan por número dentro de cada tramo: `1.2` va antes que `1.10`. */
export const compararCodigos = (a: string, b: string) => a.localeCompare(b, 'es', { numeric: true });

export interface SeleccionDeCuentas {
  /** Una cuenta: si es de detalle sale ella; si no, sus cuentas de detalle de abajo. */
  cuentaId?: string;
  /** Rango de códigos: incluye las cuentas de abajo de la última (`1.2` abarca `1.2.01`). */
  codigoDesde?: string;
  codigoHasta?: string;
}

function descendientes(cuentas: readonly CuentaDelBalance[], raizId: string): Set<string> {
  const ids = new Set([raizId]);
  let crecio = true;
  while (crecio) {
    crecio = false;
    for (const cuenta of cuentas) {
      if (cuenta.padreId !== null && ids.has(cuenta.padreId) && !ids.has(cuenta.id)) {
        ids.add(cuenta.id);
        crecio = true;
      }
    }
  }
  return ids;
}

function enElRangoDeCodigos(codigo: string, { codigoDesde, codigoHasta }: SeleccionDeCuentas): boolean {
  const despuesDelInicio = codigoDesde === undefined || compararCodigos(codigo, codigoDesde) >= 0;
  const antesDelFin =
    codigoHasta === undefined || compararCodigos(codigo, codigoHasta) <= 0 || codigo.startsWith(`${codigoHasta}.`);
  return despuesDelInicio && antesDelFin;
}

/** Las cuentas de detalle que pide el filtro, en orden de código; sin filtro, todas las de detalle. */
export function cuentasDeDetalleSegun(
  cuentas: readonly CuentaDelBalance[],
  seleccion: SeleccionDeCuentas,
): CuentaDelBalance[] {
  const dentro = seleccion.cuentaId === undefined ? null : descendientes(cuentas, seleccion.cuentaId);
  return cuentas
    .filter((cuenta) => cuenta.esDeDetalle)
    .filter((cuenta) => dentro === null || dentro.has(cuenta.id))
    .filter((cuenta) => enElRangoDeCodigos(cuenta.codigo, seleccion))
    .sort((a, b) => compararCodigos(a.codigo, b.codigo));
}
