import { sumarDias } from '../periodos-de-planilla.js';
import { estaEnElRango, inicioDeLaSemana } from './calendario-de-calculo.js';
import { tramoDeLaFecha, type ContextoDeCalculo } from './contexto.js';
import { pagaAsueto } from './devengado.js';
import type { CondicionDeCalculo, TrabajadorDeCalculo } from './entrada.js';
import { esDeOtraSemana } from './semanas-de-otro-grupo.js';

/** Lo que dice de una condición si sus días acreditan para el séptimo. */
export type CondicionQueAcredita = Pick<CondicionDeCalculo, 'tipoDePago' | 'unidadDelSalario'>;

/**
 * La condición que regía en la fecha: la del tramo propio; fuera de ellos, la que ya cubrió otra planilla y, si no la hay,
 * la que la persona tenía. Sin saberlo, la del tramo propio más cercano.
 */
export function condicionDeLaFecha(fecha: string, { entrada }: ContextoDeCalculo): CondicionQueAcredita | undefined {
  const propio = entrada.tramos.find((tramo) => estaEnElRango(fecha, tramo));
  if (propio !== undefined) return propio.condicion;
  const otras = entrada.condicionesDeOtrasFechas.filter((condicion) => estaEnElRango(fecha, condicion));
  return otras.find(({ pagada }) => pagada) ?? otras[0] ?? tramoDeLaFecha(entrada.tramos, fecha)?.condicion;
}

const enLaRelacion = (fecha: string, { inicioDeLaRelacion, finDeLaRelacion }: TrabajadorDeCalculo): boolean =>
  fecha >= inicioDeLaRelacion && (finDeLaRelacion === null || fecha <= finDeLaRelacion);

/**
 * ¿La fecha cuenta para el séptimo de esta planilla? En la ordinaria, desde el inicio del período tiene que caer en un
 * tramo: lo demás es de otro grupo de pago o posterior al fin. La complementaria compara contra lo que ya pagaron todos los
 * grupos, así que además cuenta lo que una planilla aprobada o pagada de otro grupo cubrió (salvo si sus semanas empiezan
 * otro día); lo que sigue sin aprobar lo paga esa planilla. Antes del período, en las dos, basta la relación.
 */
export function cuentaParaLaSemana(fecha: string, contexto: ContextoDeCalculo): boolean {
  const { entrada } = contexto;
  const { periodo, complementaria, tramos, trabajador, condicionesDeOtrasFechas } = entrada;
  const propia = tramos.some((tramo) => estaEnElRango(fecha, tramo));
  if (!complementaria && fecha >= periodo.desde) return propia;
  if (fecha > periodo.hasta || !enLaRelacion(fecha, trabajador)) return false;
  if (fecha < periodo.desde) return true;
  if (esDeOtraSemana(fecha, contexto)) return false;
  return propia || condicionesDeOtrasFechas.some((otra) => otra.pagada && estaEnElRango(fecha, otra));
}

/** ¿La condición que regía en la fecha paga el asueto aparte del salario? */
export function pagaAparteElAsueto(fecha: string, contexto: ContextoDeCalculo): boolean {
  const condicion = condicionDeLaFecha(fecha, contexto);
  return condicion !== undefined && pagaAsueto(condicion);
}

/** El descanso son los últimos 7 − divisor días de la semana según la fecha ancla. */
export function esDescanso(fecha: string, { entrada }: ContextoDeCalculo): boolean {
  const inicio = inicioDeLaSemana(fecha, entrada.fechaAncla);
  return fecha >= sumarDias(inicio, entrada.configuracion.septimoDiasDeLaSemana);
}
