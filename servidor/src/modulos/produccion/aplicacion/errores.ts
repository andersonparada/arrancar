import {
  AccesoDenegado,
  RecursoDuplicado,
  RecursoEnUso,
  RecursoNoEncontrado,
} from '../../core/compartido/aplicacion/errores.js';

export class ClaveDeCapturaRepetida extends RecursoDuplicado {
  override readonly codigo = 'clave_de_captura_repetida';

  constructor() {
    super('Eso ya se anotó con otros datos. Revise la lista de lotes antes de anotarlo de nuevo.');
  }
}

/** Poner al día mueve entradas de cualquier bodega y lo que salió de ellas: hace falta verlas todas (H-12). */
export class HaceFaltaVerTodasLasBodegas extends AccesoDenegado {
  override readonly codigo = 'hace_falta_ver_todas_las_bodegas';

  constructor() {
    super(
      'Para poner al día los costos, o deshacerlo, hace falta el permiso «Ver y usar todas las bodegas de la empresa». ' +
        'Pídaselo a quien administra los usuarios.',
    );
  }
}

export class SinPermisoDeCostos extends AccesoDenegado {
  override readonly codigo = 'sin_permiso_de_costos';

  constructor() {
    super('Este reporte lleva costos y no tiene permiso para verlos. Pídaselo a quien administra los usuarios.');
  }
}

export class CorreccionNoEncontrada extends RecursoNoEncontrado {
  constructor() {
    super('La corrección');
  }
}

/** Lo que vio quien aprueba ya no es lo que hay: se vuelve a mostrar. Nunca lleva montos (O5). */
export class CambioLoRevisado extends RecursoEnUso {
  override readonly codigo = 'cambio_lo_revisado';

  constructor() {
    super('Cambió el lote, la boleta o los avisos desde que abrió esta corrección. Revise otra vez.');
  }
}
