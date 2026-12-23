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

/** La renta en porcentaje pasaría del % del contrato sobre lo cosechado del ciclo en sus parcelas (tope duro, no configurable). */
export class RentaExcedeLaCosecha extends ReglaDeNegocioInfringida {
  readonly codigo = 'renta_excede_la_cosecha';

  constructor(entrada: { porcentaje: string; tope: string; total: string }) {
    super(
      entrada.tope === '0.0000'
        ? 'Aún no hay cosecha anotada en las parcelas de este contrato: no se puede anotar la renta.'
        : `La renta del ciclo (${entrada.total}) pasaría de ${entrada.porcentaje} % de lo cosechado en las parcelas del contrato (${entrada.tope}): baje la cantidad.`,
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

  /**
   * Con la unidad en que está devengada cuando lo que cambia es la unidad; `delCierre`, si la devengó el cierre de un
   * ciclo (no se anula: se reabre). No nombra el ciclo, porque quien edita puede no verlo.
   */
  constructor(unidad?: string, delCierre = false) {
    super(mensajeDeRentaDevengada(unidad, delCierre));
  }
}

function mensajeDeRentaDevengada(unidad: string | undefined, delCierre: boolean): string {
  if (unidad === undefined)
    return 'El contrato tiene renta en especie devengada en Cultivos que este cambio dejaría sin sustento; anule primero esa renta.';
  const otroTrato = 'Si el trato cambió, termine este contrato y registre otro.';
  return delCierre
    ? `El contrato ya tiene renta en ${unidad}, devengada al cerrar un ciclo. Si la unidad se anotó mal, reabra ese ciclo, corrija el contrato y ciérrelo de nuevo. ${otroTrato}`
    : `El contrato ya tiene renta devengada en ${unidad}. Si la unidad se anotó mal, anule esa renta, corrija el contrato y devénguela de nuevo. ${otroTrato}`;
}

/** La unidad del contrato cambia de texto y no se puede saber si es la misma en que está devengada la renta. */
export class UnidadDeRentaPorConfirmar extends ReglaDeNegocioInfringida {
  readonly codigo = 'unidad_de_renta_por_confirmar';

  constructor({ devengada, pactada }: { devengada: string; pactada: string }) {
    super(
      `El contrato tiene renta devengada en «${devengada}» y quedaría en «${pactada}». Confirme que es la misma unidad.`,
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

/** La renta en porcentaje y la de «por cosecha» dependen de la cosecha: el destino debe ser un ciclo, no la bolsa común. */
export class RentaRequiereCiclo extends ReglaDeNegocioInfringida {
  readonly codigo = 'renta_requiere_ciclo';

  constructor() {
    super(
      'La renta en porcentaje de la cosecha o por cosecha depende de la cosecha: devénguela en el ciclo que la produjo, no en la bolsa común.',
    );
  }
}

/** El porcentaje de la cosecha se devenga una vez por ciclo (en el mes de la cosecha o en cada corte). */
export class PorcentajeYaDevengadoEnElCiclo extends ReglaDeNegocioInfringida {
  readonly codigo = 'porcentaje_ya_devengado_en_el_ciclo';

  constructor() {
    super(
      'La renta en porcentaje de la cosecha ya está devengada para ese contrato en ese ciclo; anule la anterior para registrarla de nuevo.',
    );
  }
}

/** El mes no cae en la vida del ciclo: contarlo en él puede contar dos veces el mismo costo con la bolsa o con otro ciclo. */
export class RentaFueraDeLaVidaDelCiclo extends ReglaDeNegocioInfringida {
  readonly codigo = 'renta_fuera_de_la_vida_del_ciclo';

  constructor(motivo: string) {
    super(`La renta de ese mes no cae en la vida del ciclo: ${motivo}.`);
  }
}

/** En un mismo contrato y mes, los ciclos ocupan todas las parcelas: mandar además renta a la bolsa la contaría dos veces. */
export class RentaMezclaCicloYBolsa extends ReglaDeNegocioInfringida {
  readonly codigo = 'renta_mezcla_ciclo_y_bolsa';

  constructor() {
    super(
      'En ese mes el contrato ya devenga renta en ciclos que ocupan todas sus parcelas; no se mezcla con la bolsa común porque el costo se contaría dos veces.',
    );
  }
}

/** Contra qué se comparó el artículo de la renta. */
export type ComparacionDeArticulo = 'contrato' | 'renta_anterior';

const ARTICULO_DISTINTO: Readonly<Record<ComparacionDeArticulo, { bloqueado: string; porConfirmar: string }>> = {
  contrato: {
    bloqueado:
      'El artículo no es el del contrato y la empresa no lo permite: use el del contrato o corríjalo en Parcelas.',
    porConfirmar: 'El artículo no es el del contrato: confirme que es el producto que se entrega.',
  },
  renta_anterior: {
    bloqueado:
      'El artículo es distinto al de las rentas vigentes de este contrato y la empresa no lo permite: use el mismo artículo.',
    porConfirmar:
      'El artículo es distinto al de las rentas vigentes de este contrato: confirme que es el producto que se entrega.',
  },
};

/** El artículo es distinto al del contrato (o al de sus rentas) y hay que confirmarlo, o la empresa no lo permite. */
export class ArticuloDeRentaDistinto extends ReglaDeNegocioInfringida {
  readonly codigo: string;

  constructor({ bloqueado, contra }: { bloqueado: boolean; contra: ComparacionDeArticulo }) {
    super(ARTICULO_DISTINTO[contra][bloqueado ? 'bloqueado' : 'porConfirmar']);
    this.codigo = bloqueado ? 'articulo_de_renta_distinto' : 'articulo_de_renta_por_confirmar';
  }
}
