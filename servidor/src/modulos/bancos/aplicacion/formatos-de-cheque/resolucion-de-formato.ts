import { FormatoDeChequeDañado, FormatoDeChequeInvalido } from '../../dominio/errores-de-impresion.js';
import type { ClaveDePlantilla } from '../../dominio/formatos-de-cheque/clave-de-plantilla.js';
import { plantillaDeFabrica } from '../../dominio/formatos-de-cheque/semilla-de-plantillas.js';
import type { FormatoDeCheque } from '../../dominio/formatos-de-cheque/tipos.js';
import { resolverEnCapas } from './resolucion-en-capas.js';

/**
 * El formato que se imprime: la plantilla de fábrica con los ajustes de la cuenta encima, revisado completo. Una clave
 * que no existe en la lista cerrada de campos se rechaza. (IC-15 lo cambia por la versión guardada de la base.)
 * @throws FormatoDeChequeInvalido si los ajustes o el resultado no cumplen el esquema.
 */
export function resolverFormato(base: ClaveDePlantilla, ajustes: unknown): FormatoDeCheque {
  return resolverEnCapas({
    base: plantillaDeFabrica(base).formato,
    ajustesDeCuenta: ajustes,
    ajusteDeChequera: {},
  }).formato;
}

/**
 * Lo mismo, pero para un formato ya guardado: un JSON viejo que dejó de ser válido no imprime un cheque mal puesto.
 * @throws FormatoDeChequeDañado si no cumple el esquema.
 */
export function resolverFormatoGuardado(guardado: {
  nombre: string;
  base: ClaveDePlantilla;
  ajustes: unknown;
}): FormatoDeCheque {
  try {
    return resolverFormato(guardado.base, guardado.ajustes);
  } catch (error) {
    if (error instanceof FormatoDeChequeInvalido) throw new FormatoDeChequeDañado(guardado.nombre);
    throw error;
  }
}

/** La plantilla de fábrica sin ajustes. */
export const formatoDeFabrica = (clave: ClaveDePlantilla): FormatoDeCheque => plantillaDeFabrica(clave).formato;
