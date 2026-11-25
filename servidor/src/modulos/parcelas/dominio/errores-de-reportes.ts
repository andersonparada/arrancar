import { DatoInvalido } from '../../core/compartido/dominio/errores.js';

/** El reporte pide un intervalo que termina antes de empezar. */
export class PeriodoDeReporteInvertido extends DatoInvalido {
  readonly codigo = 'periodo_de_reporte_invertido';

  constructor() {
    super('La fecha «desde» no puede ser posterior a la fecha «hasta».', { campo: 'desde' });
  }
}
