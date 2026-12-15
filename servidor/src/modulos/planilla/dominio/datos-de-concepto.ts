import type { Naturaleza, TipoDeConcepto } from './naturalezas.js';

export const FORMAS_DE_CALCULO = [
  'monto_fijo',
  'monto_mensual',
  'por_dia',
  'por_hora',
  'por_unidad',
  'porcentaje',
  'formula',
  'sistema',
] as const;

export type FormaDeCalculo = (typeof FORMAS_DE_CALCULO)[number];

export const BASES_DE_PORCENTAJE = ['seguridad_social', 'isr', 'ordinario', 'devengado', 'conceptos'] as const;

export type BaseDePorcentaje = (typeof BASES_DE_PORCENTAJE)[number];

/** Lo que se escribe de un concepto; las afectaciones salen de su naturaleza (o se ajustan aparte, con motivo). */
export interface DatosDeConcepto {
  /** Lo usan las fórmulas: mayúsculas, dígitos y guion bajo. */
  codigo: string;
  nombre: string;
  nombreEnRecibo: string | null;
  tipo: TipoDeConcepto;
  naturaleza: Naturaleza;
  formaDeCalculo: FormaDeCalculo;
  /** Obligatoria con `bonificacion_productividad_documentada`: el sistema de metas o el acuerdo que la respalda. */
  referenciaDeProductividad: string | null;
  /** Predeterminado, hasta 4 decimales (un porcentaje o un monto); nunca pasa por `float`. */
  valor: string | null;
  /** El monto fijo se prorratea por los días pagados. */
  proporcional: boolean;
  baseDePorcentaje: BaseDePorcentaje | null;
  /** Con base `conceptos`: los conceptos cuya suma es la base. */
  conceptosBaseIds: string[];
  unidad: string | null;
  /** Con forma `formula`: la fórmula escrita; el dominio la analiza y guarda también su árbol. */
  formulaTexto: string | null;
  ordenEnRecibo: number;
  imprimir: boolean;
  activo: boolean;
}

/** Tope de conceptos por empresa y de referencias entre ellos (revisión de ciclos y orden de cálculo; S8). */
export const TOPE_DE_CONCEPTOS = 300;
export const TOPE_DE_REFERENCIAS = 2000;
