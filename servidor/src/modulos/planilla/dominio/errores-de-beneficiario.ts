import { DescuentoInvalido } from './errores-de-descuento.js';

/** Una retención para un tercero, que no es embargo, sin decir a quién se entrega. */
export class DescuentoSinBeneficiario extends DescuentoInvalido {
  override readonly codigo = 'descuento_sin_beneficiario';

  constructor() {
    super('Elija quién recibe lo retenido: todo lo que se retiene para un tercero tiene un beneficiario.');
  }
}
