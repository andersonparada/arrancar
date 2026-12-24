import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { montoLegible } from '../../../core/compartido/dominio/monto-legible.js';

/** Un monto en centavos como se lee en los mensajes: «-Q 16,010.00», con separador de miles. */
export const montoEnTexto = (centavos: number): string => montoLegible(deCentavos(centavos));

/** El saldo de una cuenta (Debe − Haber) dicho por su lado y no con signo: «acreedor Q 20,010.00». */
export function saldoLegible(centavos: number): string {
  if (centavos === 0) return montoEnTexto(0);
  return `${centavos < 0 ? 'acreedor' : 'deudor'} ${montoEnTexto(Math.abs(centavos))}`;
}
