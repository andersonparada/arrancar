import type { ActividadDeSalarioMinimo } from './salario-minimo.js';

export const TIPOS_DE_PAGO = ['sueldo', 'jornal', 'destajo', 'mixto', 'comision'] as const;
export const PERIODICIDADES = ['mensual', 'quincenal', 'catorcenal', 'semanal'] as const;
export const UNIDADES_DEL_SALARIO = ['mes', 'quincena', 'semana', 'dia', 'hora'] as const;
export const JORNADAS = ['diurna', 'mixta', 'nocturna', 'parcial'] as const;
export const DESTINOS_DEL_COSTO = ['administracion', 'ventas', 'produccion'] as const;
export const CLASES_DE_TRABAJO = ['manual', 'intelectual', 'domestico'] as const;
export const TIPOS_DE_CONTRATO = ['indefinido', 'plazo_fijo', 'obra_determinada'] as const;
/** Si la labor del puesto es de todo el año o de temporada (CT arts. 25 y 26); de ella sale el contrato que se propone. */
export const NATURALEZAS_DE_LA_LABOR = ['permanente', 'temporal'] as const;

export type TipoDePago = (typeof TIPOS_DE_PAGO)[number];
export type Periodicidad = (typeof PERIODICIDADES)[number];
export type UnidadDelSalario = (typeof UNIDADES_DEL_SALARIO)[number];
export type Jornada = (typeof JORNADAS)[number];
export type DestinoDelCosto = (typeof DESTINOS_DEL_COSTO)[number];
export type ClaseDeTrabajo = (typeof CLASES_DE_TRABAJO)[number];
export type TipoDeContrato = (typeof TIPOS_DE_CONTRATO)[number];
export type NaturalezaDeLaLabor = (typeof NATURALEZAS_DE_LA_LABOR)[number];

/**
 * Sus días se pagan por el calendario y no por lo que trabaja: el sueldo y «solo comisión» (PL-COM). A ninguno de los
 * dos se le paga el séptimo semanal ni se le anotan días.
 */
export const cobraPorCalendario = (tipoDePago: TipoDePago): boolean =>
  tipoDePago === 'sueldo' || tipoDePago === 'comision';

/** Ni el destajo ni «solo comisión» llevan salario base. */
export const sinSalarioBase = (tipoDePago: TipoDePago): boolean =>
  tipoDePago === 'destajo' || tipoDePago === 'comision';

/** Un concepto que el puesto propone con su valor; nulos, se usa el del concepto. */
export interface ConceptoDePuesto {
  conceptoId: string;
  /** Hasta 4 decimales, nunca negativo; nunca pasa por `float`. */
  valor: string | null;
  /** Hasta 2 decimales, mayor que cero. */
  cantidad: string | null;
}

/** Lo que se escribe de un puesto (`docs/modulos/diseno-planilla.md` §21.3). */
export interface DatosDePuesto {
  nombre: string;
  descripcion: string | null;
  departamentoId: string | null;
  actividad: ActividadDeSalarioMinimo;
  tipoDePago: TipoDePago;
  periodicidad: Periodicidad;
  /** Nulo en el destajo y en un puesto confidencial: el salario se pone entonces en la condición. */
  salarioBase: string | null;
  unidadDelSalario: UnidadDelSalario | null;
  jornada: Jornada;
  /** Obligatorias con la jornada parcial; en las demás, nulas. */
  horasSemanales: string | null;
  destinoDelCosto: DestinoDelCosto;
  claseDeTrabajo: ClaseDeTrabajo;
  naturalezaDeLaLabor: NaturalezaDeLaLabor;
  conceptos: ConceptoDePuesto[];
  activo: boolean;
}

/** Tope de conceptos por puesto (defensa contra solicitudes desmedidas). */
export const TOPE_DE_CONCEPTOS_POR_PUESTO = 40;
