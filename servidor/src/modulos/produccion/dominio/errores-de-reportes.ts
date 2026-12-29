import { DatoInvalido } from '../../core/compartido/dominio/errores.js';

export class RangoDeReporteInvalido extends DatoInvalido {
  readonly codigo = 'rango_de_reporte_invalido';

  constructor(maximoDeDias: number) {
    super(`La fecha inicial va antes que la final y el período puede tener hasta ${maximoDeDias} días.`);
  }
}
