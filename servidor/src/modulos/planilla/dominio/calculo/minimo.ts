import type { ContextoDeCalculo } from './contexto.js';
import type { DiasDelTramo } from './dias.js';
import { deCentavosEnteros } from './dinero.js';
import { entre, esMenor, fraccion, menor, por, sumaDe } from './fraccion.js';
import type { LineaCalculada } from './salida.js';

/** Horas semanales de la jornada diurna: contra ellas se prorratea la jornada parcial. */
const HORAS_SEMANALES_DE_REFERENCIA = 44;
/** La especie de alimentos cuenta para el mínimo hasta el 30 % del salario (Constitución art. 102 d; C1). */
const PORCENTAJE_TOPE_DE_LA_ESPECIE = 30;

/** Lo que se paga por jornada: lo de la condición y las novedades, sin el séptimo ni los asuetos, que se derivan de ello. */
const esSalarioPorJornada = ({ afectaciones, origen, tipo }: LineaCalculada): boolean =>
  tipo === 'ingreso' && afectaciones.cuentaParaMinimo && origen !== 'sistema';

/** La especie solo cuenta con actividad agrícola y hasta el 30 % del salario (C1); `ventaja_economica` nunca (§3.11). */
function especieQueCuenta(lineas: readonly LineaCalculada[], dias: readonly DiasDelTramo[], salario: number): number {
  const agricola = dias.some(({ tramo }) => tramo.condicion.actividad === 'agricola');
  const especie = lineas
    .filter((linea) => linea.naturaleza === 'especie_alimentos_campo')
    .reduce((suma, linea) => suma + linea.monto, 0);
  if (!agricola) return 0;
  return Math.min(especie, Math.floor((salario * PORCENTAJE_TOPE_DE_LA_ESPECIE) / 100));
}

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
  const salario = lineas.filter(esSalarioPorJornada).filter((l) => l.naturaleza !== 'especie_alimentos_campo');
  const dinero = salario.reduce((suma, linea) => suma + linea.monto, 0);
  const total = dinero + especieQueCuenta(lineas, dias, dinero);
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
