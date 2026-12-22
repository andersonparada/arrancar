import { RecursoEnUso } from '../../core/compartido/aplicacion/errores.js';

/** El valor de la existencia ya está en la contabilidad con su tipo actual (CT-INV, decisión 9; HTTP 409). */
export class TipoDeInventarioFijo extends RecursoEnUso {
  override readonly codigo = 'tipo_de_inventario_fijo';

  constructor() {
    super(
      'No se puede cambiar el tipo de inventario porque el artículo tiene existencias y su valor ya está en la contabilidad con el tipo actual.',
      { campo: 'tipoDeInventario' },
    );
  }
}
