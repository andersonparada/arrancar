import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** El contrato no sirve para devengar renta en especie (no es recibido, no es en especie o no estaba vigente ese mes). */
export class ContratoSinRentaEnEspecie extends ReglaDeNegocioInfringida {
  readonly codigo = 'contrato_sin_renta_en_especie';

  constructor(motivo: string) {
    super(`El contrato no sirve para devengar renta en especie: ${motivo}.`);
  }
}

/** El destino (ciclo o localidad de la bolsa) no corresponde a las parcelas o a la localidad del contrato. */
export class RentaFueraDelContrato extends ReglaDeNegocioInfringida {
  readonly codigo = 'renta_fuera_del_contrato';

  constructor(motivo: string) {
    super(`La renta no corresponde al contrato: ${motivo}.`);
  }
}

/** Ese contrato ya devengó la renta de ese mes en ese destino. */
export class RentaYaDevengada extends ReglaDeNegocioInfringida {
  readonly codigo = 'renta_ya_devengada';

  constructor() {
    super(
      'La renta de ese mes ya está devengada para ese contrato y destino; anule la anterior para registrarla de nuevo.',
    );
  }
}
