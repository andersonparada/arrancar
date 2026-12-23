import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

export class RangoDeCarteraInvalido extends DatoInvalido {
  readonly codigo = 'rango_de_reporte_invalido';

  constructor() {
    super('La fecha inicial no puede ser posterior a la final.', { campo: 'desde' });
  }
}

export class RangoDeCarteraMuyLargo extends DatoInvalido {
  readonly codigo = 'rango_de_reporte_muy_largo';

  constructor(meses: number) {
    super(`El reporte admite como máximo ${meses} meses.`, { campo: 'desde' });
  }
}

export class ReporteDeCarteraConDemasiadasLineas extends ReglaDeNegocioInfringida {
  readonly codigo = 'reporte_con_demasiadas_lineas';

  constructor(lineas: number, maximo: number) {
    super(
      `El reporte tiene ${lineas} líneas y la pantalla muestra hasta ${maximo}: acorte el rango o expórtelo a Excel.`,
    );
  }
}
