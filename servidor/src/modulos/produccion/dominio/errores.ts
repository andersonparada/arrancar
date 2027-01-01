import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

export class RecetaInvalida extends DatoInvalido {
  readonly codigo = 'receta_invalida';
}

export class RecetaCircular extends ReglaDeNegocioInfringida {
  readonly codigo = 'receta_circular';

  constructor() {
    super('La receta usa lo mismo que produce (directamente o a través de otra receta).');
  }
}

export class IngredienteMuyPequeno extends DatoInvalido {
  readonly codigo = 'ingrediente_muy_pequeno';

  constructor() {
    super('Una cantidad es demasiado pequeña. Use una unidad más pequeña para este artículo.');
  }
}

/** Lo que ya se publicó no se cambia: se publica otra versión. */
export class VersionPublicada extends ReglaDeNegocioInfringida {
  readonly codigo = 'version_publicada';

  constructor(mensaje = 'La versión publicada no se cambia: guarde un borrador y publíquelo con otra fecha.') {
    super(mensaje);
  }
}

export class RecetaAlVenderDentroDeOtra extends ReglaDeNegocioInfringida {
  readonly codigo = 'receta_al_vender_dentro_de_otra';

  constructor() {
    super(
      'Todavía no se puede usar dentro de una receta algo que se hace al vender: ponga sus ingredientes directamente.',
    );
  }
}

export class AlVenderNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'al_vender_no_disponible';

  constructor() {
    super('«Al momento de venderlo» no está disponible en su cuenta.');
  }
}

export class RecetaInactiva extends ReglaDeNegocioInfringida {
  readonly codigo = 'receta_inactiva';

  constructor() {
    super('La receta está inactiva: reactívela primero.');
  }
}

export class RecetaDeVariosProductos extends ReglaDeNegocioInfringida {
  readonly codigo = 'receta_de_varios_productos';

  constructor() {
    super('Esta receta da varios productos: solo se anota por lote.');
  }
}

export class ProductoHechoAlVender extends ReglaDeNegocioInfringida {
  readonly codigo = 'producto_hecho_al_vender';

  constructor() {
    super('Algo que sale de esta receta ya se hace al momento de venderlo: no puede ser las dos cosas.');
  }
}

export class ProductoDeOtraRecetaPorLote extends ReglaDeNegocioInfringida {
  readonly codigo = 'producto_de_varios_no_se_hace_al_vender';

  constructor() {
    super('Este producto ya sale de una receta de varios productos: no se puede hacer al momento de venderlo.');
  }
}

export class FaltaElPrecioDeProducto extends ReglaDeNegocioInfringida {
  readonly codigo = 'falta_precio_de_producto';

  constructor(producto: string, verCostos: boolean) {
    super(`Falta el precio de ${producto}.${verCostos ? '' : ' Lo pone quien puede ver costos.'}`);
  }
}

export class SinBorrador extends ReglaDeNegocioInfringida {
  readonly codigo = 'sin_borrador';

  constructor() {
    super('No hay ningún cambio sin publicar.');
  }
}

export class VigenciaInvalida extends ReglaDeNegocioInfringida {
  readonly codigo = 'vigencia_invalida';

  constructor(ultima: string) {
    super(`La fecha desde la que rige debe ser posterior a la de la versión anterior (${ultima}).`);
  }
}

export class RecetaNoEsAlVender extends ReglaDeNegocioInfringida {
  readonly codigo = 'receta_no_es_al_vender';

  constructor(producto: string) {
    super(`«${producto}» no tiene una receta en uso que se haga al momento de venderlo.`);
  }
}

export class RecetaSinVersionEnLaFecha extends ReglaDeNegocioInfringida {
  readonly codigo = 'receta_sin_version_en_la_fecha';

  constructor(producto: string, fecha: string) {
    super(`La receta de «${producto}» todavía no regía el ${fecha.split('-').reverse().join('/')}.`);
  }
}
