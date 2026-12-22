import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { ETIQUETA_DE_TIPO_DE_INVENTARIO, type TipoDeInventario } from './tipos-de-inventario.js';

/** Anular devolvería existencia de un tipo de inventario que el artículo ya no tiene. */
export class TipoDeInventarioDistinto extends ReglaDeNegocioInfringida {
  readonly codigo = 'tipo_de_inventario_distinto';

  constructor(delMovimiento: TipoDeInventario, delArticulo: TipoDeInventario) {
    super(
      `Este movimiento es de “${ETIQUETA_DE_TIPO_DE_INVENTARIO[delMovimiento]}” y el artículo ahora es ` +
        `“${ETIQUETA_DE_TIPO_DE_INVENTARIO[delArticulo]}”. Como no tiene existencias, regrese primero el tipo y ` +
        'vuelva a anular.',
    );
  }
}
