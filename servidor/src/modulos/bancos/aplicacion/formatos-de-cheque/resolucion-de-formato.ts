import { FormatoDeChequeDañado, FormatoDeChequeInvalido } from '../../dominio/errores-de-impresion.js';
import type { ClaveDePlantilla } from '../../dominio/formatos-de-cheque/clave-de-plantilla.js';
import { plantillaDeFabrica } from '../../dominio/formatos-de-cheque/semilla-de-plantillas.js';
import type { FormatoDeCheque } from '../../dominio/formatos-de-cheque/tipos.js';
import { resolverEnCapas } from './resolucion-en-capas.js';

/**
 * El formato de la cuenta: la versión de la base con los ajustes de la cuenta encima, revisado completo. Una clave que
 * no existe en la lista cerrada de campos se rechaza.
 * @throws FormatoDeChequeInvalido si los ajustes o el resultado no cumplen el esquema.
 */
export function resolverFormato(base: FormatoDeCheque, ajustes: unknown): FormatoDeCheque {
  return resolverEnCapas({ base, ajustesDeCuenta: ajustes, ajusteDeChequera: {} }).formato;
}

/**
 * Lo mismo, pero para un formato ya guardado: un JSON viejo que dejó de ser válido no imprime un cheque mal puesto.
 * @throws FormatoDeChequeDañado si no cumple el esquema.
 */
export function resolverFormatoGuardado(guardado: {
  nombre: string;
  base: FormatoDeCheque;
  ajustes: unknown;
}): FormatoDeCheque {
  try {
    return resolverFormato(guardado.base, guardado.ajustes);
  } catch (error) {
    if (error instanceof FormatoDeChequeInvalido) throw new FormatoDeChequeDañado(guardado.nombre);
    throw error;
  }
}

/** La versión 1 de una base de fábrica, tal como la sembró la migración. */
export const formatoDeFabrica = (clave: ClaveDePlantilla): FormatoDeCheque => plantillaDeFabrica(clave).formato;
