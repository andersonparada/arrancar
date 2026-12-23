import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { DescuentoInvalido } from './errores-de-descuento.js';

export class CausaDeAnulacionObligatoria extends DescuentoInvalido {
  override readonly codigo = 'causa_de_anulacion_obligatoria';

  constructor() {
    super('Elija por qué se anula: se registró por error o se le perdona al trabajador.', { campo: 'causa' });
  }
}

export class RegistroPorErrorSoloEnDeudas extends DescuentoInvalido {
  override readonly codigo = 'registro_por_error_solo_en_deudas';

  constructor() {
    super(
      'Anular por error de registro aplica a una deuda con el patrono o a un anticipo entregado en efectivo, sin banco ni retiro.',
      { campo: 'causa' },
    );
  }
}

/** Con abonos, reintegros o condonaciones ya no se puede decir que se registró mal. */
export class RegistroPorErrorConMovimientos extends ReglaDeNegocioInfringida {
  readonly codigo = 'registro_por_error_con_movimientos';

  constructor(
    mensaje = 'La deuda ya tiene abonos, reintegros o condonaciones: no se puede anular por error de registro.',
  ) {
    super(mensaje);
  }
}

/** El anticipo que nunca llegó y que la persona ya abonó es una remisión, sin camino propio (§37.23, punto 8). */
export const MENSAJE_DE_ANTICIPO_YA_PAGADO =
  'Esta persona ya pagó parte de un anticipo que no recibió. Primero devuélvale lo que pagó y guarde su constancia. ' +
  'No anule el abono si no le entregó el dinero. Si se le descontó en planilla, deje de descontarle y consulte a su contador. ' +
  'Cuando se lo haya devuelto, registre el dinero que no salió como abono, con el motivo "Efectivo no entregado": la deuda ' +
  'queda en cero';

export const MENSAJE_DE_DEUDA_YA_DESCONTADA =
  'Esta persona ya pagó parte de una deuda que se registró por error. Primero devuélvale lo que pagó y guarde su ' +
  'constancia. Deje de descontarle y consulte a su contador';

/** En un anticipo entregado sin Bancos hay que decir qué pasó con el dinero; no hay valor propuesto (§37.20). */
export class DineroDeLaCajaObligatorio extends DescuentoInvalido {
  override readonly codigo = 'dinero_de_la_caja_obligatorio';

  constructor() {
    super('Diga si el dinero salió de la caja.', { campo: 'dineroDeLaCaja' });
  }
}

/** La respuesta sobre la caja o el anticipo correcto en un descuento al que no se le pregunta (§37.27, 1). */
export class DatosDeLaCajaNoAplican extends DescuentoInvalido {
  override readonly codigo = 'datos_de_la_caja_no_aplican';

  constructor() {
    super(
      'A este descuento no se le pregunta por la caja: no envíe si salió el dinero ni otro anticipo. No se anuló nada.',
      { campo: 'dineroDeLaCaja' },
    );
  }
}

/** Faltan o no sirven los datos del anticipo correcto, cuando el dinero salió a otra persona. */
export class AnticipoCorrectoInvalido extends DescuentoInvalido {
  override readonly codigo = 'anticipo_correcto_invalido';

  constructor(mensaje: string) {
    super(mensaje, { campo: 'correcto' });
  }
}
