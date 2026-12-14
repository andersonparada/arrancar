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

/** Entre todos los destinos, el mes devengaría más de lo que el contrato pacta por período. */
export class RentaExcedeLoPactado extends ReglaDeNegocioInfringida {
  readonly codigo = 'renta_excede_lo_pactado';

  constructor(entrada: { pactada: string; devengada: string }) {
    super(
      `El contrato pacta ${entrada.pactada} por período y ese mes ya tiene ${entrada.devengada} devengadas en otros destinos: reparta la renta entre ellos sin pasar de lo pactado.`,
    );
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

/** El cambio del contrato dejaría sin sustento la renta en especie ya devengada; sin nombrar ciclo ni localidad (S-1). */
export class ContratoConRentaDevengada extends ReglaDeNegocioInfringida {
  readonly codigo = 'contrato_con_renta_devengada';

  constructor() {
    super(
      'El contrato tiene renta en especie devengada en Cultivos que este cambio dejaría sin sustento; anule primero esa renta.',
    );
  }
}

/** Quitar parcelas del ciclo lo dejaría sin ninguna del contrato que le devengó renta en especie. */
export class CicloConRentaEnEspecie extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_con_renta_en_especie';

  constructor() {
    super(
      'El ciclo tiene renta en especie devengada de un contrato y debe conservar al menos una de las parcelas de ese contrato; anule primero esa renta.',
    );
  }
}
