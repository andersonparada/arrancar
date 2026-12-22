import { DatoInvalido } from '../../core/compartido/dominio/errores.js';

/** Las fechas del reporte van al revés o abarcan más de lo que se permite en una consulta. */
export class RangoDeReporteInvalido extends DatoInvalido {
  readonly codigo = 'rango_de_reporte_invalido';

  constructor(maximoDeDias: number) {
    super(
      `Las fechas del reporte no son válidas: «desde» no puede ser posterior a «hasta» y el período llega a ${maximoDeDias} días.`,
    );
  }
}
