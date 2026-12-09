import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import type { DatosDePuesto, Jornada, UnidadDelSalario } from './datos-de-puesto.js';
import type { Circunscripcion } from './salario-minimo.js';

/** Algo que el usuario debe saber de un puesto sin que le impida guardarlo. */
export interface AvisoDePuesto {
  codigo: string;
  mensaje: string;
}

/** Las horas de la jornada ordinaria diaria (CT art. 116); la parcial se compara por hora contra la diurna. */
const HORAS_DE_LA_JORNADA: Record<Jornada, bigint> = { diurna: 8n, mixta: 7n, nocturna: 6n, parcial: 8n };
/** Las 44 horas semanales de la jornada diurna: contra ellas se prorratea la jornada parcial. */
const DECIMAS_DE_HORA_SEMANAL_COMPLETA = 440n;

/** Lo del puesto que decide si su salario alcanza el mínimo. */
export type PagoDelPuesto = Pick<DatosDePuesto, 'salarioBase' | 'unidadDelSalario' | 'jornada' | 'horasSemanales'>;

/** El mínimo de la ley, en centavos, de la actividad y la circunscripción que se compara. */
export interface MinimoEnCentavos {
  diario: bigint;
  mensual: bigint;
}

/** El mínimo escrito como fracción `numerador / denominador` de la unidad en que se paga el salario. */
function minimoEnLaUnidad(unidad: UnidadDelSalario, minimo: MinimoEnCentavos, jornada: Jornada) {
  if (unidad === 'mes') return { numerador: minimo.mensual, denominador: 1n };
  if (unidad === 'quincena') return { numerador: minimo.mensual, denominador: 2n };
  if (unidad === 'semana') return { numerador: minimo.diario * 7n, denominador: 1n };
  if (unidad === 'dia') return { numerador: minimo.diario, denominador: 1n };
  return { numerador: minimo.diario, denominador: HORAS_DE_LA_JORNADA[jornada] };
}

/** La jornada parcial cobra proporcional a sus horas; el pago por hora ya lo es. */
function proporcionDeLaJornada({ jornada, horasSemanales, unidadDelSalario }: PagoDelPuesto) {
  if (jornada !== 'parcial' || horasSemanales === null || unidadDelSalario === 'hora') {
    return { numerador: 1n, denominador: 1n };
  }
  const decimas = BigInt(horasSemanales.replace('.', ''));
  return { numerador: decimas, denominador: DECIMAS_DE_HORA_SEMANAL_COMPLETA };
}

/**
 * ¿El salario del puesto queda bajo el mínimo (CT art. 105)? El mínimo se lleva a la unidad del salario y, con jornada
 * parcial, se prorratea por sus horas. Un puesto sin salario (destajo o confidencial) no se compara. Todo en centavos
 * enteros, sin divisiones: se comparan fracciones cruzadas.
 */
export function bajoElMinimo(puesto: PagoDelPuesto, minimo: MinimoEnCentavos): boolean {
  if (puesto.salarioBase === null || puesto.unidadDelSalario === null) return false;
  const base = minimoEnLaUnidad(puesto.unidadDelSalario, minimo, puesto.jornada);
  const parte = proporcionDeLaJornada(puesto);
  const salario = BigInt(aCentavos(puesto.salarioBase));
  return salario * base.denominador * parte.denominador < base.numerador * parte.numerador;
}

/** Los mínimos de la ley, de texto con dos decimales a centavos. */
export function minimoEnCentavos(diario: string, mensual: string): MinimoEnCentavos {
  return { diario: BigInt(aCentavos(diario)), mensual: BigInt(aCentavos(mensual)) };
}

/** El aviso de que el salario del puesto queda bajo el mínimo de alguna circunscripción; nunca trae cifras. */
export function avisoDeSalarioBajoElMinimo(circunscripciones: readonly Circunscripcion[]): AvisoDePuesto | null {
  if (circunscripciones.length === 0) return null;
  const cuales = circunscripciones.join(' y ');
  return {
    codigo: 'puesto_bajo_minimo',
    mensaje: `El salario del puesto queda por debajo del mínimo de ley en la circunscripción ${cuales}. La revisión por trabajador se hace con su localidad al crear la condición y al calcular.`,
  };
}

/** Código de Trabajo, art. 92: el trabajo manual se paga en plazo no mayor de una quincena. */
export function avisoDePeriodoDePago({
  claseDeTrabajo,
  periodicidad,
}: Pick<DatosDePuesto, 'claseDeTrabajo' | 'periodicidad'>): AvisoDePuesto | null {
  if (claseDeTrabajo !== 'manual' || periodicidad !== 'mensual') return null;
  return {
    codigo: 'periodo_de_pago_mayor_al_legal',
    mensaje:
      'El Código de Trabajo (art. 92) manda pagar al trabajador manual en plazos no mayores de una quincena. Un pago mensual solo es legal para el trabajo intelectual o doméstico.',
  };
}
