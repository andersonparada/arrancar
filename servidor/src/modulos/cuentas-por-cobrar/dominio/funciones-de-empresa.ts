import { CreditoSinCartera } from './errores-de-funciones.js';

/** Las cuatro funciones que cada empresa enciende o apaga (`docs/modulos/diseno-ventas-y-caja.md` §24.3). */
export const NOMBRES_DE_FUNCIONES = ['caja', 'credito', 'cartera', 'controlDeExistencias'] as const;
export type NombreDeFuncion = (typeof NOMBRES_DE_FUNCIONES)[number];

/** Qué usa la empresa de Ventas y cobros. */
export type FuncionesDeEmpresa = Readonly<Record<NombreDeFuncion, boolean>>;

/** Lo que cambia entre dos estados: qué se apaga y qué se enciende. */
export interface CambiosDeFunciones {
  apaga: readonly NombreDeFuncion[];
  enciende: readonly NombreDeFuncion[];
}

/** Apagar estas dos exige la autorización de una segunda persona (§24.8-K): se pierde control del efectivo y la mercadería. */
export const FUNCIONES_CON_SEGUNDA_PERSONA: readonly NombreDeFuncion[] = ['caja', 'controlDeExistencias'];

/** Cómo se llama cada función en la sesión del cliente (`sesion.config(...)`). */
export const CLAVE_DE_FUNCION: Readonly<Record<NombreDeFuncion, string>> = {
  caja: 'cuentas-por-cobrar.funciones.caja',
  credito: 'cuentas-por-cobrar.funciones.credito',
  cartera: 'cuentas-por-cobrar.funciones.cartera',
  controlDeExistencias: 'cuentas-por-cobrar.funciones.control_de_existencias',
};

/** Qué se apaga y qué se enciende al pasar de `antes` a `despues`. */
export function cambiosEntre(antes: FuncionesDeEmpresa, despues: FuncionesDeEmpresa): CambiosDeFunciones {
  return {
    apaga: NOMBRES_DE_FUNCIONES.filter((funcion) => antes[funcion] && !despues[funcion]),
    enciende: NOMBRES_DE_FUNCIONES.filter((funcion) => !antes[funcion] && despues[funcion]),
  };
}

export function hayCambios({ apaga, enciende }: CambiosDeFunciones): boolean {
  return apaga.length + enciende.length > 0;
}

/** Si el cambio apaga algo que exige segunda persona. */
export function exigeSegundaPersona({ apaga }: CambiosDeFunciones): boolean {
  return apaga.some((funcion) => FUNCIONES_CON_SEGUNDA_PERSONA.includes(funcion));
}

/**
 * El crédito vive de la cartera: sin ella no hay a quién cobrarle. Se apagan en el mismo cambio o la cartera se queda.
 * @throws CreditoSinCartera si el estado final tiene el crédito encendido y la cartera apagada.
 */
export function exigirCoherencia(despues: FuncionesDeEmpresa): void {
  if (despues.credito && !despues.cartera) throw new CreditoSinCartera();
}

/** Los valores que la sesión del cliente recibe para ocultar el menú; la regla siempre la aplica el servidor. */
export function valoresDeSesionDe(funciones: FuncionesDeEmpresa): Record<string, boolean> {
  return Object.fromEntries(NOMBRES_DE_FUNCIONES.map((funcion) => [CLAVE_DE_FUNCION[funcion], funciones[funcion]]));
}
