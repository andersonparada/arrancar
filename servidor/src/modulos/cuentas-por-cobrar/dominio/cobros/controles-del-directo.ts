import { createHash } from 'node:crypto';

/** La acción de `autorizaciones_de_caja` que ampara un cobro directo sobre el tope (§24.8-E, condición 2). */
export const ACCION_DEL_COBRO_DIRECTO = 'cobro_directo_sobre_tope';

/** Lo que la autorización de la segunda persona amarra: quién, cuánto, con qué y cuándo. */
export interface OperacionDeCobroDirecto {
  clienteId: string;
  montoCentavos: number;
  medio: string;
  fecha: string;
}

/**
 * El sha-256 de la operación, que la segunda persona liga a su autorización de un solo uso. Quien emite la
 * autorización calcula este mismo texto, así que la autorización de un cobro no sirve para otro.
 */
export function hashDelCobroDirecto({ clienteId, montoCentavos, medio, fecha }: OperacionDeCobroDirecto): string {
  const texto = [ACCION_DEL_COBRO_DIRECTO, clienteId, montoCentavos, medio, fecha].join('|');
  return createHash('sha256').update(texto).digest('hex');
}

/**
 * Un cobro directo pide segunda persona cuando pasa del tope de la empresa. Con el tope en cero (el valor por
 * omisión) la piden todos: sin caja ni banco que lo respalden, nadie cobra a solas hasta que la empresa decida un
 * monto.
 */
export const pideSegundaPersona = (montoCentavos: number, topeCentavos: number): boolean =>
  montoCentavos > topeCentavos;
