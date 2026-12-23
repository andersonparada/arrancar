import { RecursoEnUso } from '../../core/compartido/aplicacion/errores.js';
import { ETIQUETA_DE_TIPO_DE_INVENTARIO, type TipoDeInventario } from '../dominio/tipos-de-inventario.js';

/** Solo se completa el soporte de un faltante aprobado que quedó sin él (HTTP 409). */
export class SoporteNoCompletable extends RecursoEnUso {
  override readonly codigo = 'soporte_no_completable';

  constructor() {
    super('Solo se puede completar el soporte, con su número y su archivo, de un faltante aprobado que quedó sin él.');
  }
}

/** Anular devolvería existencia de un tipo de inventario que el artículo ya no tiene (HTTP 409). */
export class TipoDeInventarioDistinto extends RecursoEnUso {
  override readonly codigo = 'tipo_de_inventario_distinto';

  constructor(delMovimiento: TipoDeInventario, delArticulo: TipoDeInventario) {
    super(
      `Este movimiento es de “${ETIQUETA_DE_TIPO_DE_INVENTARIO[delMovimiento]}” y el artículo ahora es ` +
        `“${ETIQUETA_DE_TIPO_DE_INVENTARIO[delArticulo]}”. Como no tiene existencias, regrese primero el tipo y ` +
        'vuelva a anular.',
    );
  }
}
