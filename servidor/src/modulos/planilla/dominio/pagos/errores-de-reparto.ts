import { DatoInvalido } from '../../../core/compartido/dominio/errores.js';
import { fechaEnPalabras } from './correccion-de-pago.js';

/** El efectivo de un retiro no pudo pagarse antes de retirarlo. */
export class PagoAnteriorAlRetiro extends DatoInvalido {
  readonly codigo = 'pago_anterior_al_retiro';

  constructor(fechaDelRetiro: string) {
    super(`El efectivo se retiró el ${fechaEnPalabras(fechaDelRetiro)}: no pudo pagarse antes.`, { campo: 'fecha' });
  }
}
