import type { MinimoDeLey } from '../../salario-minimo.js';
import { deCentavosEnteros, numeroDeTexto } from '../dinero.js';
import { aEntero, entre, esMenor, fraccion, menor, por, type Fraccion } from '../fraccion.js';
import { totalParaElMinimo } from '../salario-por-jornada.js';

/** El mínimo en la unidad de pago: el mensual publicado para el mes y la quincena; del diario salen el día y la semana. */
const MINIMO_DE_LA_UNIDAD: Readonly<Record<string, (minimo: MinimoDeLey) => Fraccion>> = {
  dia: ({ diario }) => deCentavosEnteros(diario),
  mes: ({ mensual }) => deCentavosEnteros(mensual),
  quincena: ({ mensual }) => fraccion(mensual, 2),
  semana: ({ diario }) => fraccion(diario * 365, 52),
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
  /** De `dinero`, los complementos: el tope de la especie se mide sin ellos. */
  complementos?: number;
  diasTrabajados: string;
}

/** Si la persona gana el mínimo o menos; `desconocido` cuando no hay con qué compararlo y rige la regla de §31.1. */
export type ComparacionConElMinimo = 'no_supera' | 'supera' | 'desconocido';

/** Horas de la jornada ordinaria diaria como máximo (CT art. 116): con ellas se lleva la tarifa por hora a un salario diario. */
const HORAS_DE_LA_JORNADA: Readonly<Record<string, number>> = { diurna: 8, mixta: 7, nocturna: 6, parcial: 8 };

/** Las horas de la jornada ordinaria pactada; sin jornada o desconocida, 8 (la parcial también, para que el mínimo quede en proporción, art. 116). */
export const horasDeLaJornada = (jornada: string | undefined): number => HORAS_DE_LA_JORNADA[jornada ?? 'diurna'] ?? 8;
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
function porHora(condicion: SalarioDeLaCondicion, { diario }: MinimoDeLey): ParaComparar {
  const horas = horasDeLaJornada(condicion.jornada);
  return {
    salario: por(deCentavosEnteros(condicion.salarioBase ?? 0), fraccion(horas)),
    minimo: deCentavosEnteros(diario),
  };
}

/**
 * Por día, semana, quincena o mes: el salario y el mínimo en la unidad de pago, con el mínimo en proporción si la jornada es
 * parcial. El mínimo se redondea al centavo, como en el recibo: la mitad de un mensual impar no se puede pagar exacta.
 */
function porUnidad(condicion: SalarioDeLaCondicion, minimoDeLaUnidad: Fraccion): ParaComparar {
  const minimo = por(minimoDeLaUnidad, proporcionDeLaJornada(condicion));
  return { salario: deCentavosEnteros(condicion.salarioBase ?? 0), minimo: fraccion(aEntero(minimo)) };
}

/** A destajo o por tarea: lo ordinario de la ventana entre los días efectivamente trabajados. */
function aDestajo(
  condicion: SalarioDeLaCondicion,
  { diario }: MinimoDeLey,
  ventana: OrdinarioDeLaVentanaDelSalario | null,
): ParaComparar | null {
  const dias = ventana === null ? null : numeroDeTexto(ventana.diasTrabajados);
  if (ventana === null || dias === null || dias.num <= 0n) return null;
  return {
    salario: entre(deCentavosEnteros(totalParaElMinimo(ventana, condicion.actividad === 'agricola')), dias),
    minimo: por(deCentavosEnteros(diario), proporcionDeLaJornada(condicion)),
  };
}

function paraComparar(
  condicion: SalarioDeLaCondicion,
  minimo: MinimoDeLey,
  ventana: OrdinarioDeLaVentanaDelSalario | null,
): ParaComparar | null {
  const { unidadDelSalario, salarioBase } = condicion;
  if (salarioBase === null) return aDestajo(condicion, minimo, ventana);
  if (unidadDelSalario === 'hora') return porHora(condicion, minimo);
  const deLaUnidad = unidadDelSalario === null ? undefined : MINIMO_DE_LA_UNIDAD[unidadDelSalario];
  return deLaUnidad === undefined ? null : porUnidad(condicion, deLaUnidad(minimo));
}

/**
 * ¿La persona gana el mínimo o menos («salario ordinario que no supera el mínimo», CT art. 96 a)? Se compara con el
 * mínimo de su actividad y circunscripción, a la fecha de fin:
 * - por día o semana: el salario de la última condición contra el diario llevado a esa unidad;
 * - por mes o quincena: contra el mensual publicado (o su mitad);
 * - por hora: la tarifa por las horas de la jornada ordinaria pactada (8 diurna, 7 mixta, 6 nocturna);
 * - a destajo o por tarea: lo ordinario de la ventana (con el criterio de `minimo.ts`: sin séptimos, asuetos ni
 *   ventaja económica, y la especie hasta el 30 % solo con actividad agrícola) entre los días efectivamente trabajados.
 * La jornada parcial compara en proporción. Sin mínimo, sin salario o sin recibos en la ventana no se adivina:
 * `desconocido`, y rige §31.1 (se retiene según la orden y se avisa).
 */
export function compararConElMinimo(
  condicion: SalarioDeLaCondicion,
  minimo: MinimoDeLey | null,
  ventana: OrdinarioDeLaVentanaDelSalario | null = null,
): ComparacionConElMinimo {
  if (minimo === null) return 'desconocido';
  const pareja = paraComparar(condicion, minimo, ventana);
  if (pareja === null) return 'desconocido';
  return esMenor(pareja.minimo, pareja.salario) ? 'supera' : 'no_supera';
}
