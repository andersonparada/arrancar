import { AccesoDenegado, RecursoDuplicado } from '../../core/compartido/aplicacion/errores.js';

/** El primer documento ya está: reemplazarlo pide poder anular pérdidas. */
export class ActaDePerdidaYaAdjunta extends RecursoDuplicado {
  override readonly codigo = 'acta_ya_adjunta';

  constructor() {
    super('La pérdida ya tiene su documento: para reemplazarlo pida ayuda a quien puede anular pérdidas.');
  }
}

/** Declarar un acta o cambiar la referencia puede mover la contabilidad: no basta con registrar pérdidas. */
export class DeclaracionPideAnular extends AccesoDenegado {
  override readonly codigo = 'declaracion_pide_anular';

  constructor() {
    super(
      'Para declarar un acta o una denuncia, o cambiar la referencia, pida ayuda a quien puede anular pérdidas: puede ' +
        'cambiar la contabilidad',
    );
  }
}
