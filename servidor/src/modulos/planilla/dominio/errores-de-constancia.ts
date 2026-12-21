import { DatoInvalido } from '../../core/compartido/dominio/errores.js';

/** Falta la constancia de una deuda con el patrono, o no es la que pide su subtipo (CT arts. 61, 62 y 99). */
export class ConstanciaObligatoria extends DatoInvalido {
  readonly codigo = 'constancia_obligatoria';

  constructor(mensaje: string, campo: string) {
    super(mensaje, { campo });
  }
}

/** Un daño solo se descuenta con la aceptación escrita del trabajador o una sentencia (CT art. 61). */
export class DanosSinAceptacionNiSentencia extends DatoInvalido {
  readonly codigo = 'danos_sin_aceptacion_ni_sentencia';

  constructor() {
    super(
      'Un descuento por daños solo procede con la aceptación escrita del trabajador o con una sentencia (CT art. 61). Indíquela como constancia.',
      { campo: 'constanciaTipo' },
    );
  }
}
