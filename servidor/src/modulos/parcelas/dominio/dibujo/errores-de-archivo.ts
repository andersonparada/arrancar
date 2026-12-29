import { CargaDemasiadoGrande, DatoInvalido } from '../../../core/compartido/dominio/errores.js';

/** Los mensajes son fijos a propósito: nada de lo que trae el archivo se repite en un error. */
export class FaltaElKml extends DatoInvalido {
  readonly codigo = 'falta_el_archivo';

  constructor() {
    super('Adjunte el archivo KML.');
  }
}

export class KmlDemasiadoGrande extends CargaDemasiadoGrande {
  readonly codigo = 'archivo_demasiado_grande';

  constructor() {
    super('El archivo pesa más de 1 MB: en Google Earth guarde solo el terreno, no la carpeta entera.');
  }
}

export class EsUnKmz extends DatoInvalido {
  readonly codigo = 'archivo_kmz';

  constructor() {
    super('Este archivo es un KMZ: ábralo en Google Earth y guárdelo como KML.');
  }
}

export class KmlNoValido extends DatoInvalido {
  readonly codigo = 'kml_no_valido';

  constructor() {
    super('El archivo no es un KML bien formado: guárdelo otra vez desde Google Earth como KML.');
  }
}

export class ArchivoSinFiguras extends DatoInvalido {
  readonly codigo = 'archivo_sin_figuras';

  constructor() {
    super('El archivo no trae terrenos: en Google Earth dibuje el contorno con «Polígono» y guárdelo como KML.');
  }
}

export class ArchivoConDemasiadasFiguras extends DatoInvalido {
  readonly codigo = 'archivo_con_demasiadas_figuras';

  constructor(tope: string) {
    super(`El archivo admite hasta ${tope}: guarde en otro archivo solo los terrenos que necesita.`);
  }
}
