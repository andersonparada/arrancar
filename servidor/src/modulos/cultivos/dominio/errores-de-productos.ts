import { DatoInvalido } from '../../core/compartido/dominio/errores.js';

/** Un producto del cultivo no cumple sus reglas. */
export class ProductoDeCultivoInvalido extends DatoInvalido {
  readonly codigo: string = 'producto_de_cultivo_invalido';
}

/** Las calidades que cuentan en la producción deben poder sumarse: misma unidad base de medida. */
export class CalidadesEnUnidadesDistintas extends DatoInvalido {
  readonly codigo = 'calidades_en_unidades_distintas';

  constructor() {
    super('Las calidades que cuentan en la producción deben estar en la misma unidad base para poder sumarse.');
  }
}

/** El artículo elegido no sirve como producto de cosecha. */
export class ArticuloNoEsProducto extends DatoInvalido {
  readonly codigo = 'articulo_no_es_producto';

  constructor(nombre: string) {
    super(`"${nombre}" debe ser un artículo activo de tipo producto terminado para ser producto de un cultivo.`);
  }
}

/** El producto de cosecha debe manejar lotes para que el ciclo pueda crear el lote de la cosecha. */
export class ArticuloSinLotes extends DatoInvalido {
  readonly codigo = 'articulo_sin_lotes';

  constructor(nombre: string) {
    super(`"${nombre}" debe manejar lotes para ser producto de un cultivo.`);
  }
}
