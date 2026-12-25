import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Los mensajes dicen por qué sin nombrar a quien guarda el dinero (MOD-VIS). */
export class DineroGuardadoNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'dinero_guardado_no_disponible';

  constructor() {
    super('Pagar con el dinero guardado de las ventas no está disponible en su cuenta.');
  }
}

export class PagoConClaveReutilizada extends ReglaDeNegocioInfringida {
  readonly codigo = 'clave_de_idempotencia_reutilizada';

  constructor() {
    super('Ese pago ya se envió con otros datos. Revise la lista de pagos antes de registrarlo de nuevo.');
  }
}

/** Devolverlo como éxito imprimiría el recibo de un pago anulado. */
export class PagoRepetidoYaAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'pago_repetido_ya_anulado';

  constructor() {
    super('Ese pago ya se registró y después se anuló. Para volver a pagar, abra la ventana de nuevo.');
  }
}
