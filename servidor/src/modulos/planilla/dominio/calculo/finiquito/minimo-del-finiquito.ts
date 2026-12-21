import { deCentavosEnteros, numeroDeTexto } from '../dinero.js';
import { aEntero, esMenor, fraccion, por, sumaDe, type Fraccion } from '../fraccion.js';
import type { LineaCalculada } from '../salida.js';

/** Cuántos días del mes de referencia entran en cada unidad de pago: el mínimo mensual publicado es el diario × 365/12. */
const DIAS_DE_LA_UNIDAD: Readonly<Record<string, Fraccion>> = {
  dia: fraccion(1),
  mes: fraccion(365, 12),
  quincena: fraccion(365, 24),
  semana: fraccion(365, 52),
};

/** Lo de la última condición que decide si la persona gana el mínimo o menos. */
export interface SalarioDeLaCondicion {
  unidadDelSalario: string | null;
  /** Centavos; nulo en el destajo. */
  salarioBase: number | null;
}

/**
 * ¿La persona gana el mínimo o menos («salario ordinario que no supera el mínimo», CT art. 96 a)? Se compara el salario de
 * su última condición con el mínimo diario de su actividad y circunscripción, llevado a la misma unidad de pago. Sin
 * mínimo conocido, sin salario o con una unidad que no se compara (hora, destajo) no se adivina: no.
 */
export function salarioNoSuperaElMinimo(condicion: SalarioDeLaCondicion, minimoDiario: number | null): boolean {
  const { unidadDelSalario, salarioBase } = condicion;
  const dias = unidadDelSalario === null ? undefined : DIAS_DE_LA_UNIDAD[unidadDelSalario];
  if (minimoDiario === null || salarioBase === null || dias === undefined) return false;
  const minimo = por(deCentavosEnteros(minimoDiario), dias);
  const salario = deCentavosEnteros(salarioBase);
  return !esMenor(minimo, salario);
}

/** El mínimo que no se baja con `total_con_piso`: el mínimo diario por los días de vacaciones compensadas de las líneas. */
export function pisoDeLasVacaciones(lineas: readonly LineaCalculada[], minimoDiario: number | null): number {
  if (minimoDiario === null) return 0;
  const delasVacaciones = lineas.filter(({ naturaleza }) => naturaleza === 'vacaciones_compensadas');
  const dias = sumaDe(delasVacaciones.map(({ cantidad }) => numeroDeTexto(cantidad ?? '0')));
  return aEntero(por(deCentavosEnteros(minimoDiario), dias));
}
