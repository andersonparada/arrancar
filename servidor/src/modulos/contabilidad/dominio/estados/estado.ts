import type { ClaseDeFlujo, Naturaleza } from '../clasificaciones-de-cuenta.js';
import type { Rubro, TipoDeCuenta } from '../rubros.js';

/** Una cuenta con lo que piden los estados financieros: su rubro, si es corriente y su clase de flujo. */
export interface CuentaDeEstado {
  id: string;
  codigo: string;
  nombre: string;
  naturaleza: Naturaleza;
  tipo: TipoDeCuenta;
  rubro: Rubro | null;
  corriente: boolean;
  claseDeFlujo: ClaseDeFlujo | null;
  esDeDetalle: boolean;
}

/** Una línea de un estado: `clave` es el rubro o el nombre del total, y el importe va en centavos. */
export interface FilaDeEstado {
  clave: string;
  nombre: string;
  importeCentavos: number;
}

/** Un grupo de líneas con su total (activo corriente, costos, actividades de inversión…). */
export interface SeccionDeEstado {
  clave: string;
  nombre: string;
  filas: FilaDeEstado[];
  totalCentavos: number;
}

/** El saldo con signo (deudor positivo) que suman las cuentas de detalle de un rubro. */
export interface SaldoDeRubro {
  rubro: Rubro;
  corriente: boolean;
  saldoCentavos: number;
}

/** Suma los saldos de las cuentas de detalle por rubro y por corriente; ignora las que no tienen rubro o saldo. */
export function saldosPorRubro(
  cuentas: readonly CuentaDeEstado[],
  saldos: ReadonlyMap<string, number>,
): SaldoDeRubro[] {
  const sumas = new Map<string, SaldoDeRubro>();
  for (const cuenta of cuentas) {
    const saldoCentavos = saldos.get(cuenta.id) ?? 0;
    if (!cuenta.esDeDetalle || !cuenta.rubro || saldoCentavos === 0) continue;
    const llave = `${cuenta.rubro}|${cuenta.corriente}`;
    const anterior = sumas.get(llave);
    sumas.set(llave, {
      rubro: cuenta.rubro,
      corriente: cuenta.corriente,
      saldoCentavos: (anterior?.saldoCentavos ?? 0) + saldoCentavos,
    });
  }
  return [...sumas.values()];
}

/** Lo que suman los saldos de un rubro; con `corriente` solo cuenta los de esa clase. */
export function sumaDelRubro(saldos: readonly SaldoDeRubro[], rubro: Rubro, corriente?: boolean): number {
  return saldos
    .filter((s) => s.rubro === rubro && (corriente === undefined || s.corriente === corriente))
    .reduce((total, s) => total + s.saldoCentavos, 0);
}

/** Una sección con el total de sus filas. */
export function seccionDe(datos: { clave: string; nombre: string; filas: FilaDeEstado[] }): SeccionDeEstado {
  return { ...datos, totalCentavos: datos.filas.reduce((total, fila) => total + fila.importeCentavos, 0) };
}
