import { FormatoDeChequeInvalido } from '../../dominio/errores-de-impresion.js';
import { exigirQueCabeEnElPapel } from '../../dominio/formatos-de-cheque/limites-del-papel.js';
import { exigirUnDecimal } from './exigir-un-decimal.js';
import { resolverEnCapas } from './resolucion-en-capas.js';
import type { CapasDeLaCuenta } from './revisor-de-ajustes-finos.js';

/**
 * Revisa un ajuste fino que se va a **guardar** (§13.5) y devuelve la salida del parse, que es lo que se guarda: solo
 * posiciones, con un decimal, sobre hojas que existen, y dentro del papel.
 * @throws FormatoDeChequeInvalido si trae algo que no es una posición, más de un decimal o una hoja que el formato no tiene.
 * @throws CampoFueraDelPapel si algún campo visible se sale del papel.
 */
export function revisarAjusteFino(capas: CapasDeLaCuenta, ajuste: Record<string, unknown>): Record<string, unknown> {
  exigirUnDecimal(ajuste);
  const resuelto = resolverEnCapas({ ...capas, ajusteDeChequera: ajuste });
  if (resuelto.huerfanos.length > 0) {
    throw new FormatoDeChequeInvalido('El ajuste trae campos que el formato no tiene.', {
      campos: resuelto.huerfanos.map((hoja) => `${hoja}: el formato no tiene este campo`),
    });
  }
  exigirQueCabeEnElPapel(resuelto.formato);
  return resuelto.ajusteDeChequera;
}
