/** Actividades con salario mínimo propio (Código de Trabajo art. 105 y su acuerdo gubernativo anual). */
export const ACTIVIDADES_DE_SALARIO_MINIMO = ['agricola', 'no_agricola', 'exportadora_maquila'] as const;

export type ActividadDeSalarioMinimo = (typeof ACTIVIDADES_DE_SALARIO_MINIMO)[number];

/** Circunscripción económica: 1 o 2. */
export const CIRCUNSCRIPCIONES = [1, 2] as const;

export type Circunscripcion = (typeof CIRCUNSCRIPCIONES)[number];

/** El mínimo que publica el acuerdo, en centavos. El mensual no es exactamente el diario × 365/12: se guardan los dos. */
export interface MinimoDeLey {
  diario: number;
  mensual: number;
}
