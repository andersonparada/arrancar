import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/**
 * Eliminar o blanquear algo cuyo mes ya cerró en Contabilidad lo haría desaparecer de un mes que no se puede reescribir.
 * Se anula (con su inverso), que deja el movimiento y su reversa a la vista.
 */
export class MovimientoEnPeriodoContableCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimiento_en_periodo_contable_cerrado';

  constructor(fecha: string) {
    const [anio, mes] = fecha.split('-');
    super(
      `El mes ${mes}/${anio} ya está cerrado en Contabilidad: no se puede eliminar un movimiento de ese mes. Anúlelo, que deja su rastro y su reversa.`,
      { fecha },
    );
  }
}
