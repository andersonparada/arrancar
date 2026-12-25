import { ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** Pagar con el efectivo de las ventas no se ofrece a la cuenta; el mensaje no nombra quién lo guarda (MOD-VIS). */
export class DineroGuardadoNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'dinero_guardado_no_disponible';

  constructor() {
    super('Esa forma de pago no está disponible.');
  }
}
