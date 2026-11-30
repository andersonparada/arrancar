import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** La fecha inicial del reporte es posterior a la final. */
export class RangoDeFechasInvalido extends DatoInvalido {
  readonly codigo = 'rango_de_fechas_invalido';

  constructor(desde: string, hasta: string) {
    super(`La fecha inicial (${desde}) no puede ser posterior a la final (${hasta}).`, { desde, hasta });
  }
}

/** El reporte trae más líneas de las que se muestran de una vez: hay que acotarlo. */
export class ReporteDemasiadoGrande extends ReglaDeNegocioInfringida {
  readonly codigo = 'reporte_demasiado_grande';

  constructor(limite: number) {
    super(`El reporte pasa de ${limite} líneas. Acote el rango de fechas o pida menos cuentas.`, { limite });
  }
}

/** Exige que el rango de fechas tenga sentido. */
export function exigirRangoValido(desde: string, hasta: string): void {
  if (desde > hasta) throw new RangoDeFechasInvalido(desde, hasta);
}
