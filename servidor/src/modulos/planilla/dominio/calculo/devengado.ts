import { cobraPorCalendario } from '../datos-de-puesto.js';
import { estaEnElRango, finDeLaSemana } from './calendario-de-calculo.js';
import type { CondicionDeCalculo } from './entrada.js';
import type { NovedadValuada } from './valuacion.js';

/**
 * El séptimo día semanal es del jornalero (jornal, destajo y mixto); el sueldo, sea cual sea su unidad, ya incluye el
 * descanso (CT art. 129; D22-4). «Solo comisión» tiene su sexta parte aparte, por comisión (PL-COM).
 */
export const pagaSeptimo = (condicion: Pick<CondicionDeCalculo, 'tipoDePago'>): boolean =>
  !cobraPorCalendario(condicion.tipoDePago);

/** El asueto se agrega al jornalero y al sueldo semanal; el de mes o quincena ya lo incluye (§3.9; D22-4, D22-6). */
export const pagaAsueto = (condicion: Pick<CondicionDeCalculo, 'tipoDePago' | 'unidadDelSalario'>): boolean =>
  pagaSeptimo(condicion) || condicion.unidadDelSalario === 'semana';

const ES_SALARIO = new Set(['salario_ordinario', 'salario_extraordinario']);

/** Lo devengado en la semana como salario ordinario y extraordinario por días, tareas y horas (D22-5). */
export function devengadoDeLaSemana(inicio: string, valuadas: readonly NovedadValuada[]): NovedadValuada[] {
  const semana = { desde: inicio, hasta: finDeLaSemana(inicio) };
  return valuadas.filter(
    ({ novedad, concepto }) =>
      novedad.clase !== 'monto' && ES_SALARIO.has(concepto.naturaleza) && estaEnElRango(novedad.fecha, semana),
  );
}

/** Lo devengado con lo que las novedades dicen y los complementos de cada fecha, que el séptimo y el asueto incluyen. */
export interface Devengado {
  valuadas: readonly NovedadValuada[];
  complementos: ReadonlyMap<string, number>;
}

/** La suma de la semana: lo de sus novedades más los complementos de sus fechas. */
export function baseDeLaSemana(inicio: string, { valuadas, complementos }: Devengado): number {
  const semana = { desde: inicio, hasta: finDeLaSemana(inicio) };
  const propios = devengadoDeLaSemana(inicio, valuadas).reduce((suma, { monto }) => suma + monto, 0);
  return [...complementos]
    .filter(([fecha]) => estaEnElRango(fecha, semana))
    .reduce((suma, [, monto]) => suma + monto, propios);
}
