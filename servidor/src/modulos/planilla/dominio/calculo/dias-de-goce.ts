import { sumarDias, type Periodo } from '../periodos-de-planilla.js';
import { diasDelRango, type Convencion } from './calendario-de-calculo.js';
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

/** Los tramos seguidos del rango que no son de goce. */
function sinGoce({ desde, hasta }: Periodo, contexto: ContextoDeCalculo): Periodo[] {
  const rangos: Periodo[] = [];
  for (let fecha = desde; fecha <= hasta; fecha = sumarDias(fecha, 1)) {
    if (estaDeGoce(contexto, fecha)) continue;
    const ultimo = rangos.at(-1);
    if (ultimo && sumarDias(ultimo.hasta, 1) === fecha) ultimo.hasta = fecha;
    else rangos.push({ desde: fecha, hasta: fecha });
  }
  return rangos;
}

/**
 * Los días del rango que no son de goce, con la convención del grupo. Se cuentan los que quedan y no se restan los
 * gozados: así un mes de 31 días no le quita a quien cobra sueldo ninguno de los que trabajó.
 */
export function diasSinGoce(rango: Periodo, contexto: ContextoDeCalculo, convencion: Convencion): Fraccion {
  if (!contexto.entrada.goces?.size) return fraccion(diasDelRango(rango, convencion));
  const dias = sinGoce(rango, contexto).reduce((suma, libre) => suma + diasDelRango(libre, convencion), 0);
  return mayor(CERO, fraccion(dias));
}

/** ¿El goce ya pagó el descanso de la semana que empieza en `inicio`? Entonces no se paga otro séptimo. */
export function descansoPagadoPorElGoce(inicio: string, contexto: ContextoDeCalculo): boolean {
  for (let dia = contexto.entrada.configuracion.septimoDiasDeLaSemana; dia < 7; dia++) {
    if (estaDeGoce(contexto, sumarDias(inicio, dia))) return true;
  }
  return false;
}
