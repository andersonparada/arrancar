import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del contrato no cumple sus reglas. */
export class ContratoInvalido extends DatoInvalido {
  readonly codigo: string = 'contrato_invalido';
}

/** La renta escrita no corresponde a la clase de contrato o está incompleta. */
export class RentaIncoherenteConLaClase extends DatoInvalido {
  readonly codigo = 'renta_incoherente_con_la_clase';
}

/** La contraparte no existe, está inactiva o es de otra cuenta. */
export class ContraparteDeOtraCuenta extends DatoInvalido {
  readonly codigo = 'contraparte_de_otra_cuenta';

  constructor() {
    super('La contraparte no existe o no es un tercero activo de su cuenta.');
  }
}

/** Una parcela del contrato es de otra localidad. */
export class ParcelaDeContratoDeOtraLocalidad extends DatoInvalido {
  readonly codigo = 'parcela_de_otra_localidad';

  constructor(codigo: string) {
    super(`La parcela ${codigo} no es de la localidad del contrato.`);
  }
}

/** El contrato no cubre ninguna parcela, o repite una. */
export class ParcelasDeContratoInvalidas extends DatoInvalido {
  readonly codigo = 'parcelas_de_contrato_invalidas';
}

/** El código escrito en una fila importada no es de ninguna parcela. */
export class ParcelaDeContratoInexistente extends DatoInvalido {
  readonly codigo = 'parcela_inexistente';

  constructor(codigo: string) {
    super(`No existe la parcela con código "${codigo}".`);
  }
}

/** La contraparte escrita en una fila importada no es de ningún tercero. */
export class ContraparteInexistente extends DatoInvalido {
  readonly codigo = 'contraparte_inexistente';

  constructor(texto: string) {
    super(`No existe un tercero con el NIT o el nombre "${texto}".`);
  }
}

/** La acción solo se hace con un contrato vigente. */
export class ContratoNoVigente extends ReglaDeNegocioInfringida {
  readonly codigo = 'contrato_no_vigente';

  constructor() {
    super('Solo se puede hacer con un contrato vigente.');
  }
}

/** Cambiar la localidad, la clase o el lado es otro contrato. */
export class CambioDeLocalidadOClaseDeContrato extends ReglaDeNegocioInfringida {
  readonly codigo = 'contrato_cambio_de_localidad_o_clase';

  constructor() {
    super('La localidad, la clase y el lado de un contrato no cambian: anúlelo y registre otro.');
  }
}

/** El contrato otorgado abrió un uso cedido: cambiar sus parcelas o su inicio lo dejaría descuadrado. */
export class CambioQueDescuadraElUsoCedido extends ReglaDeNegocioInfringida {
  readonly codigo = 'contrato_cambio_descuadra_el_uso_cedido';

  constructor() {
    super(
      'Este contrato abrió el uso cedido de sus parcelas: para cambiar las parcelas o la fecha de inicio, anúlelo y registre otro.',
    );
  }
}

/** Elegir el artículo o la unidad de la renta en especie necesita Inventarios activo. */
export class RequiereInventarios extends ReglaDeNegocioInfringida {
  readonly codigo = 'requiere_inventarios';

  constructor() {
    super(
      'Para elegir el artículo o la unidad, active Inventarios. También puede dejar solo el producto y la unidad escritos.',
    );
  }
}

type CampoDeInventarios = 'articuloId' | 'unidadDeEspecieId';

const FALTA: Readonly<Record<CampoDeInventarios, string>> = {
  articuloId: 'Su empresa pide el artículo de Inventarios en los contratos con renta en especie: elíjalo.',
  unidadDeEspecieId: 'Su empresa pide la unidad de Inventarios en los contratos con renta en especie: elíjala.',
};

const INVALIDA: Readonly<Record<CampoDeInventarios, string>> = {
  articuloId: 'Elija un artículo activo de Inventarios.',
  unidadDeEspecieId: 'Elija una unidad activa de Inventarios.',
};

/** La empresa exige el artículo (y la unidad) y el contrato no los trae. */
export class FaltaElegirDeInventarios extends DatoInvalido {
  readonly codigo = 'falta_elegir_de_inventarios';

  constructor(campo: CampoDeInventarios) {
    super(FALTA[campo], { campo });
  }
}

/** Lo elegido no existe, está inactivo o es de otra empresa. */
export class EleccionDeInventariosInvalida extends DatoInvalido {
  readonly codigo = 'eleccion_de_inventarios_invalida';

  constructor(campo: CampoDeInventarios) {
    super(INVALIDA[campo], { campo });
  }
}
