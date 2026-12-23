import { DescuentoInvalido } from './errores-de-descuento.js';

/** El formulario general ya no crea anticipos: se registran en Anticipos, con firma o huella (§37.23, punto 1). */
export class AnticipoSoloDesdeAnticipos extends DescuentoInvalido {
  override readonly codigo = 'anticipo_solo_desde_anticipos';

  constructor() {
    super(
      'Un anticipo se registra en «Registrar anticipo». Por Excel solo se cargan saldos, con su fecha de entrega.',
      {
        campo: 'fechaDeEntregaAnterior',
      },
    );
  }
}
