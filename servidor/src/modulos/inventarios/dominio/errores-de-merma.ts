import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del dictamen o del porcentaje de control no cumple sus reglas. */
export class MargenDeMermaInvalido extends DatoInvalido {
  readonly codigo = 'margen_de_merma_invalido';
}

/** Dos márgenes vigentes no se traslapan en el mismo artículo y bodega. */
export class MargenDeMermaTraslapado extends ReglaDeNegocioInfringida {
  readonly codigo = 'margen_de_merma_traslapado';

  constructor(articulo: string) {
    super(`Ya hay un porcentaje que cubre «${articulo}» en esas fechas y bodega. Anúlelo antes de registrar otro.`);
  }
}

export class MargenDeMermaYaAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'margen_de_merma_ya_anulado';

  constructor() {
    super('Ese porcentaje ya está anulado.');
  }
}

export class DictamenNoEsPdf extends DatoInvalido {
  readonly codigo = 'dictamen_no_es_pdf';

  constructor() {
    super('El dictamen se adjunta en un archivo PDF.');
  }
}

/** Registrar o anular un porcentaje afecta a varias bodegas. */
export class MermaSinAlcanceTotal extends ReglaDeNegocioInfringida {
  readonly codigo = 'merma_sin_alcance_total';

  constructor() {
    super('Para registrar o anular un porcentaje de merma necesita ver todas las bodegas.');
  }
}

/** Entre el cierre del conteo y la aprobación, la merma que se permite bajó. */
export class MermaCambio extends ReglaDeNegocioInfringida {
  readonly codigo = 'merma_cambio';

  constructor() {
    super('Lo vendido o el dictamen cambió. Vuelva a calcular la merma.');
  }
}

export class SinMermaPorRecalcular extends ReglaDeNegocioInfringida {
  readonly codigo = 'sin_merma_por_recalcular';

  constructor() {
    super('Este ajuste no tiene merma normal que volver a calcular.');
  }
}
