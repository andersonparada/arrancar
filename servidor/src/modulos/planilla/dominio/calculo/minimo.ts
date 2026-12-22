import type { ContextoDeCalculo } from './contexto.js';
import type { DiasDelTramo } from './dias.js';
import { deCentavosEnteros } from './dinero.js';
import { entre, esMenor, fraccion, menor, por, sumaDe } from './fraccion.js';
import { salarioYEspecie, totalParaElMinimo, type LineaParaElMinimo } from './salario-por-jornada.js';
import type { LineaCalculada } from './salida.js';

/** Horas semanales de la jornada diurna: contra ellas se prorratea la jornada parcial. */
const HORAS_SEMANALES_DE_REFERENCIA = 44;

const paraElMinimo = (linea: LineaCalculada): LineaParaElMinimo => ({
  ...linea,
  cuentaParaMinimo: linea.afectaciones.cuentaParaMinimo,
});
/**
 * El mínimo por día del último tramo. El mínimo mensual publicado es el diario × 365/12: quien cobra por mes o quincena
 * se compara con esa equivalencia repartida entre los días del mes (30 o los reales), no con el diario a secas.
 */
function minimoPorDia(minimo: number, dias: readonly DiasDelTramo[], contexto: ContextoDeCalculo) {
  const ultimo = dias[dias.length - 1];
  const diario = deCentavosEnteros(minimo);
  const unidad = ultimo?.tramo.condicion.unidadDelSalario;
  if (ultimo === undefined || ultimo.esJornalero || (unidad !== 'mes' && unidad !== 'quincena')) return diario;
  const delMes = unidad === 'mes' ? contexto.convencion.divisorMensual : 30;
  return por(diario, fraccion(365, 12 * delMes));
}

/** El mínimo por día, proporcional a las horas de la jornada parcial del último tramo. */
function minimoDeLaJornada(minimo: number, dias: readonly DiasDelTramo[], contexto: ContextoDeCalculo) {
  const condicion = dias[dias.length - 1]?.tramo.condicion;
  const completo = minimoPorDia(minimo, dias, contexto);
  if (condicion?.jornada !== 'parcial' || condicion.horasSemanales === null) return completo;
  const horas = fraccion(Math.round(Number(condicion.horasSemanales) * 10), 10);
  return por(completo, menor(fraccion(1), entre(horas, fraccion(HORAS_SEMANALES_DE_REFERENCIA))));
}

/** Compara el salario ordinario por día laborado con el mínimo de la jornada; `null` si no se puede (sin mínimo o sin días). */
function contraElMinimo(
  contexto: ContextoDeCalculo,
  dias: readonly DiasDelTramo[],
  lineas: readonly LineaCalculada[],
): 'menor' | 'igual' | 'mayor' | null {
  const { minimoDiario } = contexto.entrada;
  const trabajados = sumaDe(dias.map((tramo) => (tramo.esJornalero ? tramo.laborados : tramo.pagados)));
  if (minimoDiario === null || trabajados.num === 0n) return null;
  const agricola = dias.some(({ tramo }) => tramo.condicion.actividad === 'agricola');
  const total = totalParaElMinimo(salarioYEspecie(lineas.map(paraElMinimo)), agricola);
  const promedio = entre(fraccion(total), trabajados);
  const minimo = minimoDeLaJornada(minimoDiario, dias, contexto);
  if (esMenor(promedio, minimo)) return 'menor';
  return esMenor(minimo, promedio) ? 'mayor' : 'igual';
}

/**
 * ¿El salario ordinario por jornada queda bajo el mínimo diario de la actividad y la circunscripción? (§3.11, D8). Se
 * compara el promedio por día laborado (al destajista, su devengado ordinario entre los días laborados) con el mínimo,
 * proporcional a la jornada parcial. Avisa, no bloquea. Sin mínimo o sin días no se revisa: no se adivina.
 */
export const estaBajoElMinimo = (
  contexto: ContextoDeCalculo,
  dias: readonly DiasDelTramo[],
  lineas: readonly LineaCalculada[],
): boolean => contraElMinimo(contexto, dias, lineas) === 'menor';

/** ¿El salario ordinario no supera el mínimo («gana el mínimo o menos», CT art. 96 a)? Sin mínimo conocido, no. */
export const noSuperaElMinimo = (
  contexto: ContextoDeCalculo,
  dias: readonly DiasDelTramo[],
  lineas: readonly LineaCalculada[],
): boolean => ['menor', 'igual'].includes(contraElMinimo(contexto, dias, lineas) ?? 'mayor');
