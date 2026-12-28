import { sumarDias, type Periodo } from '../periodos-de-planilla.js';
import { diasDelRango, estaEnElRango, type Convencion } from './calendario-de-calculo.js';
import type { ContextoDeCalculo } from './contexto.js';
import { fraccion, mayor, CERO, type Fraccion } from './fraccion.js';

/**
 * Los días de un goce de vacaciones que paga su propia planilla (o que ya se pagó antes de Arrancar): esta planilla no los
 * paga, ni como sueldo, ni como asueto, ni como descanso.
 */
export const estaDeGoce = ({ entrada }: ContextoDeCalculo, fecha: string): boolean =>
  entrada.goces?.has(fecha) ?? false;

/** El salario de un día de ese goce (centavos, sin redondear). */
export const diarioDelGoceDe = ({ entrada }: ContextoDeCalculo, fecha: string): Fraccion | undefined =>
  entrada.goces?.get(fecha);

/** Cuántos días de goce caen en el rango. */
export const gozadosEn = (rango: Periodo, { entrada }: ContextoDeCalculo): number =>
  [...(entrada.goces?.keys() ?? [])].filter((fecha) => estaEnElRango(fecha, rango)).length;

/**
 * Los días del rango que la ordinaria paga, con la convención del grupo, menos los de goce que caen en él, sin bajar de 0.
 * Se restan y no se cuentan los que quedan: el goce paga días calendario y febrero completa hasta 30 los del mes, así que
 * entre las dos planillas quien cobra sueldo recibe el mes entero.
 */
export function diasSinGoce(rango: Periodo, contexto: ContextoDeCalculo, convencion: Convencion): Fraccion {
  return mayor(CERO, fraccion(diasDelRango(rango, convencion) - gozadosEn(rango, contexto)));
}

/** ¿El goce ya pagó el descanso de la semana que empieza en `inicio`? Entonces no se paga otro séptimo. */
export function descansoPagadoPorElGoce(inicio: string, contexto: ContextoDeCalculo): boolean {
  for (let dia = contexto.entrada.configuracion.septimoDiasDeLaSemana; dia < 7; dia++) {
    if (estaDeGoce(contexto, sumarDias(inicio, dia))) return true;
  }
  return false;
}
