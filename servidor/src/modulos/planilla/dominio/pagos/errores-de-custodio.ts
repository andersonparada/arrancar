import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** Cobrar el faltante al custodio exige su tercero: sin él no hay a quién llevarle la cuenta por cobrar (A3). */
export class CustodioSinTercero extends DatoInvalido {
  readonly codigo = 'custodio_sin_tercero';

  constructor() {
    super('Para cobrarle el faltante al custodio, dé de alta al custodio como tercero y escójalo.', {
      campo: 'custodioTerceroId',
    });
  }
}

/** El tercero elegido no existe en la cuenta (o es de otra): no se le puede llevar la cuenta por cobrar. */
export class TerceroDelCustodioNoExiste extends DatoInvalido {
  readonly codigo = 'tercero_del_custodio_no_existe';

  constructor() {
    super('El tercero escogido para cobrarle el faltante no existe en esta cuenta.', { campo: 'custodioTerceroId' });
  }
}

/** La empresa no permite cobrarle el faltante al custodio: el faltante solo se registra como pérdida. */
export class CobroAlCustodioNoPermitido extends ReglaDeNegocioInfringida {
  readonly codigo = 'cobro_al_custodio_no_permitido';

  constructor() {
    super('La empresa no cobra el faltante al custodio: regístrelo como pérdida.');
  }
}
