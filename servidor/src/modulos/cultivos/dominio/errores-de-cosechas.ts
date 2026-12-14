import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de la cosecha no cumple sus reglas. */
export class CosechaInvalida extends DatoInvalido {
  readonly codigo = 'cosecha_invalida';
}

/** La fecha de la cosecha no cabe en el ciclo ni en la vida de la empresa. */
export class FechaDeCosechaInvalida extends DatoInvalido {
  readonly codigo = 'fecha_de_cosecha_invalida';
}

/** El artículo cosechado no es un producto del cultivo del ciclo. */
export class ProductoNoEsDelCultivo extends DatoInvalido {
  readonly codigo = 'producto_no_es_del_cultivo';

  constructor() {
    super('El artículo no es un producto del cultivo de este ciclo: agréguelo en los productos del cultivo.');
  }
}

/** El producto es de otro destino del cultivo (el grano en un ciclo de silo, por ejemplo). */
export class ProductoDeOtroDestino extends DatoInvalido {
  readonly codigo = 'producto_de_otro_destino';

  constructor() {
    super('Ese producto es de otro destino del cultivo: el ciclo no lo da.');
  }
}

/** Para repartir el costo entre varios productos hace falta el precio de referencia de cada uno. */
export class PrecioDeReferenciaFaltante extends DatoInvalido {
  readonly codigo = 'precio_de_referencia_faltante';

  constructor(mensaje = 'Para repartir el costo entre varios productos cada uno necesita su precio de referencia.') {
    super(mensaje);
  }
}

/** El ciclo está cerrado o anulado: no admite cosechas nuevas ni anular las que tiene. */
export class CosechaDeCicloCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_no_abierto';

  constructor() {
    super('El ciclo está cerrado o anulado: reábralo para cambiar sus cosechas.');
  }
}

/** Se cosechó antes de que pasara la carencia del último insumo aplicado y la empresa pidió bloquearlo. */
export class CosechaAntesDeLaCarencia extends ReglaDeNegocioInfringida {
  readonly codigo = 'cosecha_antes_de_la_carencia';

  constructor(carenciaHasta: string) {
    super(`No se puede cosechar hasta el ${carenciaHasta}: la carencia del último insumo aplicado no ha pasado.`);
  }
}

/** La cosecha ya estaba anulada. */
export class CosechaYaAnulada extends ReglaDeNegocioInfringida {
  readonly codigo = 'cosecha_ya_anulada';

  constructor() {
    super('La cosecha ya está anulada.');
  }
}
