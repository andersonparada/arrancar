import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** El IDP es por galón en quetzales: un documento en moneda extranjera no lleva combustible (PU-14). */
export class CombustibleEnMonedaExtranjera extends ReglaDeNegocioInfringida {
  readonly codigo = 'combustible_en_moneda_extranjera';

  constructor() {
    super('El combustible solo se registra en quetzales: el IDP es por galón y se paga en quetzales.');
  }
}

/** Una nota va en la misma moneda que su factura; las facturas del sistema anterior solo existen en quetzales. */
export class MonedaDistintaALaFactura extends ReglaDeNegocioInfringida {
  readonly codigo = 'moneda_distinta_a_la_factura';

  constructor(monedaDeLaNota: string, monedaDeLaFactura: string) {
    super(
      `La nota es en ${monedaDeLaNota} y su factura en ${monedaDeLaFactura}: deben ser de la misma moneda (las facturas del sistema anterior solo en quetzales).`,
      { monedaDeLaNota, monedaDeLaFactura },
    );
  }
}
