import type { ContextoDeCalculo } from './contexto.js';
import type { DiasDelTramo } from './dias.js';
import { deCentavosEnteros } from './dinero.js';
import { aEntero, entre, fraccion, menor, por, sumaDe, type Fraccion } from './fraccion.js';
import { salarioYEspecie, totalParaElMinimo, type LineaParaElMinimo } from './salario-por-jornada.js';
import type { LineaCalculada } from './salida.js';

/** Horas semanales de la jornada diurna: contra ellas se prorratea la jornada parcial. */
const HORAS_SEMANALES_DE_REFERENCIA = 44;

const paraElMinimo = (linea: LineaCalculada): LineaParaElMinimo => ({
  ...linea,
  cuentaParaMinimo: linea.afectaciones.cuentaParaMinimo,
});
/**
 * El mínimo por día del último tramo. A quien cobra por mes o quincena se le compara con el mensual publicado, repartido
 * entre los días del mes (30 o los reales); a los demás, con el diario. `null` si no se sabe.
 */
function minimoPorDia(dias: readonly DiasDelTramo[], contexto: ContextoDeCalculo): Fraccion | null {
  const { minimoDiario, minimoMensual } = contexto.entrada;
  const ultimo = dias[dias.length - 1];
  const unidad = ultimo?.esJornalero === false ? ultimo.tramo.condicion.unidadDelSalario : null;
  if (unidad !== 'mes' && unidad !== 'quincena') {
    return minimoDiario === null ? null : deCentavosEnteros(minimoDiario);
  }
  const delMes = unidad === 'mes' ? contexto.convencion.divisorMensual : 30;
  return minimoMensual === null ? null : entre(deCentavosEnteros(minimoMensual), fraccion(delMes));
}

/** El mínimo por día, proporcional a las horas de la jornada parcial del último tramo. */
function minimoDeLaJornada(dias: readonly DiasDelTramo[], contexto: ContextoDeCalculo): Fraccion | null {
  const condicion = dias[dias.length - 1]?.tramo.condicion;
  const completo = minimoPorDia(dias, contexto);
  if (completo === null || condicion?.jornada !== 'parcial' || condicion.horasSemanales === null) return completo;
  const horas = fraccion(Math.round(Number(condicion.horasSemanales) * 10), 10);
  return por(completo, menor(fraccion(1), entre(horas, fraccion(HORAS_SEMANALES_DE_REFERENCIA))));
}

/**
 * Compara el salario ordinario de los días laborados con el mínimo que les toca; `null` si no se puede (sin mínimo o sin
 * días). El mínimo del período se redondea al centavo como las líneas: quien gana justo el mínimo no queda bajo.
 */
function contraElMinimo(
  contexto: ContextoDeCalculo,
  dias: readonly DiasDelTramo[],
  lineas: readonly LineaCalculada[],
): 'menor' | 'igual' | 'mayor' | null {
  const trabajados = sumaDe(dias.map((tramo) => (tramo.esJornalero ? tramo.laborados : tramo.pagados)));
  const minimo = minimoDeLaJornada(dias, contexto);
  if (minimo === null || trabajados.num === 0n) return null;
  const agricola = dias.some(({ tramo }) => tramo.condicion.actividad === 'agricola');
  const total = totalParaElMinimo(salarioYEspecie(lineas.map(paraElMinimo)), agricola);
  const exigido = aEntero(por(minimo, trabajados));
  if (total < exigido) return 'menor';
  return total > exigido ? 'mayor' : 'igual';
}

/**
 * ¿El salario ordinario por jornada queda bajo el mínimo diario de la actividad y la circunscripción? (§3.11, D8). Se
 * compara el promedio por día laborado (al destajista, su devengado ordinario entre los días laborados) con el mínimo
 * (el diario o, por mes y quincena, el mensual publicado), proporcional a la jornada parcial. Avisa, no bloquea. Sin mínimo
 * o sin días no se revisa: no se adivina.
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
