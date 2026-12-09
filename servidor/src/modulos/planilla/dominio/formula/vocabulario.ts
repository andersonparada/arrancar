import { CLAVES_DE_PARAMETROS } from '../parametros-legales.js';

/** Lo que el motor ofrece a una fórmula (`docs/modulos/diseno-planilla.md` §3.3). Lista cerrada: nada más se resuelve. */
export const VARIABLES_DE_FORMULA = [
  'salario_base',
  'salario_mensual',
  'salario_diario',
  'salario_hora',
  'dias_del_periodo',
  'dias_pagados',
  'dias_laborados',
  'dias_de_ausencia',
  'horas_extra',
  'unidades',
  'base_seguridad_social',
  'base_ordinaria',
  'devengado',
  'antiguedad_en_dias',
  'afiliado_igss',
] as const;

export const FUNCIONES_DE_FORMULA = ['min', 'max', 'redondear'] as const;

export const OPERADORES_DE_COMPARACION = ['>', '>=', '<', '<=', '='] as const;

export const PARAMETROS_DE_FORMULA: readonly string[] = CLAVES_DE_PARAMETROS;

/** Los límites que cortan al analizar (S8): sin ellos una fórmula escrita a propósito agotaría el proceso. */
export const LIMITES_DE_FORMULA = { nodos: 64, profundidad: 8, caracteres: 300 } as const;

export const CODIGO_DE_CONCEPTO = /^[A-Z0-9_]{1,16}$/;

export function esVariableDeFormula(nombre: string): boolean {
  return (VARIABLES_DE_FORMULA as readonly string[]).includes(nombre);
}

export function esFuncionDeFormula(nombre: string): boolean {
  return (FUNCIONES_DE_FORMULA as readonly string[]).includes(nombre);
}
