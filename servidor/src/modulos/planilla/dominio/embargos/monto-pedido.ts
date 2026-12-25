import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { ResolucionInvalida } from './errores-de-embargo.js';

/** Los centavos de un monto escrito. @throws ResolucionInvalida */
export function montoPedido(escrito: string): number {
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(escrito) || aCentavos(escrito) <= 0) {
    throw new ResolucionInvalida('Escriba el monto como un número mayor que cero, con hasta dos decimales.');
  }
  return aCentavos(escrito);
}
