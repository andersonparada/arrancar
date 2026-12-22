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
    super('Anular por error de registro solo aplica a una deuda con el patrono.', { campo: 'causa' });
  }
}

/** Con abonos, reintegros o condonaciones ya no se puede decir que se registró mal. */
export class RegistroPorErrorConMovimientos extends ReglaDeNegocioInfringida {
  readonly codigo = 'registro_por_error_con_movimientos';

  constructor() {
    super('La deuda ya tiene abonos, reintegros o condonaciones: no se puede anular por error de registro.');
  }
}
