import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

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

export class AnulacionSinDineroGuardado extends ReglaDeNegocioInfringida {
  readonly codigo = 'anulacion_sin_dinero_guardado';

  constructor() {
    super(
      'Este pago salió del dinero guardado de las ventas, que hoy no está disponible en su cuenta. Actívelo para anularlo.',
    );
  }
}

export class AnulacionDeLoGuardadoEsHoy extends DatoInvalido {
  readonly codigo = 'anulacion_de_lo_guardado_es_hoy';

  constructor() {
    super('El dinero vuelve a estar guardado hoy: anule este pago con la fecha de hoy.', { campo: 'fecha' });
  }
}

/** Reaplicar no vuelve a preguntar el motivo: quien lo necesita anula y paga de nuevo. */
export class ReaplicacionSobreElUmbral extends ReglaDeNegocioInfringida {
  readonly codigo = 'reaplicacion_sobre_el_umbral';

  constructor(mensaje: string) {
    super(`${mensaje} Anule el pago y páguelo de nuevo.`);
  }
}
