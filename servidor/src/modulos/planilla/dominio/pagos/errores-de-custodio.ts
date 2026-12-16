import { DatoInvalido } from '../../../core/compartido/dominio/errores.js';

/** Cobrar el faltante al custodio exige su tercero: sin él no hay a quién llevarle la cuenta por cobrar (A3). */
export class CustodioSinTercero extends DatoInvalido {
  readonly codigo = 'custodio_sin_tercero';

  constructor() {
    super('Para cobrarle el faltante al custodio, dé de alta al custodio como tercero y escójalo.', {
      campo: 'custodioTerceroId',
    });
  }
}
