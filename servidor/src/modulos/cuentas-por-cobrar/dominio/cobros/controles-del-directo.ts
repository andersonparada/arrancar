import { createHash } from 'node:crypto';

/** La acción de `autorizaciones_de_caja` que ampara un cobro directo sobre el tope (§24.8-E, condición 2). */
export const ACCION_DEL_COBRO_DIRECTO = 'cobro_directo_sobre_tope';

/** Lo que la autorización de la segunda persona amarra: quién, cuánto, con qué, cuándo y qué documentos paga. */
export interface OperacionDeCobroDirecto {
  clienteId: string;
  montoCentavos: number;
  medio: string;
  fecha: string;
  referencia?: string | null | undefined;
  bancoDelCheque?: string | null | undefined;
  documentos?: ReadonlyArray<{ cargoId: string; montoCentavos: number }>;
}

const limpio = (texto: string | null | undefined): string | null => texto?.trim() || null;

/**
 * El sha-256 de la operación, que la segunda persona liga a su autorización de un solo uso. Lo calcula siempre el
 * servidor, al pedir la autorización y al gastarla, así que la autorización de un cobro no sirve para otro.
 */
export function hashDelCobroDirecto(operacion: OperacionDeCobroDirecto): string {
  const { clienteId, montoCentavos, medio, fecha, documentos = [] } = operacion;
  const texto = JSON.stringify([
    ...[ACCION_DEL_COBRO_DIRECTO, 2, clienteId, montoCentavos, medio, fecha, limpio(operacion.referencia)],
    medio === 'cheque' ? limpio(operacion.bancoDelCheque) : null,
    documentos
      .map(({ cargoId, montoCentavos: centavos }) => [cargoId, centavos] as const)
      .sort(([a], [b]) => a.localeCompare(b)),
  ]);
  return createHash('sha256').update(texto).digest('hex');
}

/**
 * La huella con que se guarda la autorización de una venta directa, que trae el navegador. Va en un dominio aparte del de
 * `hashDelCobroDirecto`: así, lo que el navegador mande nunca sirve para un cobro de «Cobrar».
 */
export function huellaDeLaVentaDirecta(huella: string): string {
  return createHash('sha256').update(`${ACCION_DEL_COBRO_DIRECTO}|venta|${huella}`).digest('hex');
}

/**
 * Un cobro directo pide segunda persona cuando pasa del tope de la empresa. Con el tope en cero (el valor por
 * omisión) la piden todos: sin caja ni banco que lo respalden, nadie cobra a solas hasta que la empresa decida un
 * monto.
 */
export const pideSegundaPersona = (montoCentavos: number, topeCentavos: number): boolean =>
  montoCentavos > topeCentavos;
