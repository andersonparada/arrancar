import { deCentavosEnteros, numeroDeTexto } from '../dinero.js';
import { aEntero, entre, esMenor, fraccion, menor, por, sumaDe, type Fraccion } from '../fraccion.js';
import { totalParaElMinimo } from '../salario-por-jornada.js';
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
  /** `diurna`, `mixta`, `nocturna` o `parcial`; sin ella se supone la diurna. */
  jornada?: string;
  /** Con la jornada parcial: las horas por semana. */
  horasSemanales?: string | null;
  /** La especie de alimentos solo cuenta con actividad agrícola. */
  actividad?: string;
}

/**
 * Lo devengado en la ventana y los días efectivamente trabajados: el salario de quien cobra a destajo o por tarea. El
 * dinero y la especie son de las líneas que cuentan para el mínimo (sin séptimos, asuetos ni ventaja económica).
 */
export interface OrdinarioDeLaVentanaDelSalario {
  /** Centavos de las líneas de ingreso por jornada, sin la especie. */
  dinero: number;
  /** Centavos de la especie de alimentos del campo, sin el tope del 30 %. */
  especie: number;
  diasTrabajados: string;
}

/** Si la persona gana el mínimo o menos; `desconocido` cuando no hay con qué compararlo y rige la regla de §31.1. */
export type ComparacionConElMinimo = 'no_supera' | 'supera' | 'desconocido';

/** Horas de la jornada ordinaria diaria como máximo (CT art. 116): con ellas se lleva la tarifa por hora a un salario diario. */
const HORAS_DE_LA_JORNADA: Readonly<Record<string, number>> = { diurna: 8, mixta: 7, nocturna: 6, parcial: 8 };
const HORAS_SEMANALES_DE_REFERENCIA = 44;

/** Lo que se compara: el salario y el mínimo en la misma unidad. */
interface ParaComparar {
  salario: Fraccion;
  minimo: Fraccion;
}

/** La jornada parcial paga y se compara en proporción: el mínimo baja con sus horas (nunca sube sobre el completo). */
function proporcionDeLaJornada({ jornada, horasSemanales }: SalarioDeLaCondicion): Fraccion {
  if (jornada !== 'parcial' || horasSemanales === undefined || horasSemanales === null) return fraccion(1);
  const horas = numeroDeTexto(horasSemanales);
  return menor(fraccion(1), entre(horas, fraccion(HORAS_SEMANALES_DE_REFERENCIA)));
}

/** Por hora: la tarifa por las horas de la jornada ordinaria pactada es el salario diario equivalente. */
function porHora(condicion: SalarioDeLaCondicion, minimoDiario: number): ParaComparar {
  const horas = HORAS_DE_LA_JORNADA[condicion.jornada ?? 'diurna'] ?? 8;
  return {
    salario: por(deCentavosEnteros(condicion.salarioBase ?? 0), fraccion(horas)),
    minimo: deCentavosEnteros(minimoDiario),
  };
}

/** Por día, semana, quincena o mes: el salario y el mínimo en la unidad de pago, con el mínimo en proporción si la jornada es parcial. */
function porUnidad(condicion: SalarioDeLaCondicion, minimoDiario: number, dias: Fraccion): ParaComparar {
  const minimo = por(por(deCentavosEnteros(minimoDiario), dias), proporcionDeLaJornada(condicion));
  return { salario: deCentavosEnteros(condicion.salarioBase ?? 0), minimo };
}

/** A destajo o por tarea: lo ordinario de la ventana entre los días efectivamente trabajados. */
function aDestajo(
  condicion: SalarioDeLaCondicion,
  minimoDiario: number,
  ventana: OrdinarioDeLaVentanaDelSalario | null,
): ParaComparar | null {
  const dias = ventana === null ? null : numeroDeTexto(ventana.diasTrabajados);
  if (ventana === null || dias === null || dias.num <= 0n) return null;
  return {
    salario: entre(deCentavosEnteros(totalParaElMinimo(ventana, condicion.actividad === 'agricola')), dias),
    minimo: por(deCentavosEnteros(minimoDiario), proporcionDeLaJornada(condicion)),
  };
}

function paraComparar(
  condicion: SalarioDeLaCondicion,
  minimoDiario: number,
  ventana: OrdinarioDeLaVentanaDelSalario | null,
): ParaComparar | null {
  const { unidadDelSalario, salarioBase } = condicion;
  if (salarioBase === null) return aDestajo(condicion, minimoDiario, ventana);
  if (unidadDelSalario === 'hora') return porHora(condicion, minimoDiario);
  const dias = unidadDelSalario === null ? undefined : DIAS_DE_LA_UNIDAD[unidadDelSalario];
  return dias === undefined ? null : porUnidad(condicion, minimoDiario, dias);
}

/**
 * ¿La persona gana el mínimo o menos («salario ordinario que no supera el mínimo», CT art. 96 a)? Se compara un salario
 * diario equivalente con el mínimo diario de su actividad y circunscripción, a la fecha de fin:
 * - por día, semana, quincena o mes: el salario de la última condición contra el mínimo en esa unidad;
 * - por hora: la tarifa por las horas de la jornada ordinaria pactada (8 diurna, 7 mixta, 6 nocturna);
 * - a destajo o por tarea: lo ordinario de la ventana (con el criterio de `minimo.ts`: sin séptimos, asuetos ni
 *   ventaja económica, y la especie hasta el 30 % solo con actividad agrícola) entre los días efectivamente trabajados.
 * La jornada parcial compara en proporción. Sin mínimo, sin salario o sin recibos en la ventana no se adivina:
 * `desconocido`, y rige §31.1 (se retiene según la orden y se avisa).
 */
export function compararConElMinimo(
  condicion: SalarioDeLaCondicion,
  minimoDiario: number | null,
  ventana: OrdinarioDeLaVentanaDelSalario | null = null,
): ComparacionConElMinimo {
  if (minimoDiario === null) return 'desconocido';
  const pareja = paraComparar(condicion, minimoDiario, ventana);
  if (pareja === null) return 'desconocido';
  return esMenor(pareja.minimo, pareja.salario) ? 'supera' : 'no_supera';
}

/** Las líneas que pagan días de salario: las vacaciones y los días de salario que el propio finiquito paga (CT art. 96 a). */
const NATURALEZAS_DE_DIAS_DE_SALARIO = ['vacaciones_compensadas', 'vacaciones_gozadas', 'salario_ordinario'];

/**
 * El mínimo que no se baja con `total_con_piso` (§37.11): el mínimo diario por todos los días de salario que paga el
 * propio finiquito, es decir, las vacaciones compensadas y los días de salario de sus novedades. Los días del último
 * período que se pagan en la planilla ordinaria llevan allí su propio piso y no se cuentan dos veces.
 */
export function pisoDelFiniquito(lineas: readonly LineaCalculada[], minimoDiario: number | null): number {
  if (minimoDiario === null) return 0;
  const deDias = lineas.filter(
    ({ tipo, naturaleza }) => tipo === 'ingreso' && NATURALEZAS_DE_DIAS_DE_SALARIO.includes(naturaleza),
  );
  const dias = sumaDe(deDias.map(({ cantidad }) => numeroDeTexto(cantidad ?? '0')));
  return aEntero(por(deCentavosEnteros(minimoDiario), dias));
}
