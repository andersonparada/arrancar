import { exigirQueCabeEnElPapel } from '../../dominio/formatos-de-cheque/limites-del-papel.js';
import type { FormatoDeCheque } from '../../dominio/formatos-de-cheque/tipos.js';
import { exigirUnDecimal } from './exigir-un-decimal.js';
import { revisarFormato } from './resolucion-en-capas.js';

/**
 * Lo que se exige a un formato completo para que soporte lo guarde como base: el esquema estricto (se guarda la
 * salida del parse, nunca la entrada cruda), las medidas con un decimal y los campos dentro del papel.
 * @throws FormatoDeChequeInvalido si no cumple el esquema o tiene medidas con más de un decimal.
 * @throws CampoFueraDelPapel si algún campo visible se sale del papel.
 */
export function formatoPublicable(formato: unknown): FormatoDeCheque {
  const revisado = revisarFormato(formato);
  exigirUnDecimal(revisado);
  return exigirQueCabeEnElPapel(revisado);
}
