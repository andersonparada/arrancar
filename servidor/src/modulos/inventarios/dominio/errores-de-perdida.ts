import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/**
 * Lo que se perdió y todavía no se aprueba no lo puede sacar nadie más. No dice bodega ni cantidad: quien lo recibe
 * puede no ver la bodega de la pérdida.
 */
export class CantidadApartadaPorPerdida extends ReglaDeNegocioInfringida {
  readonly codigo = 'cantidad_apartada_por_perdida';

  constructor(articuloId?: string) {
    super(
      'No alcanza: parte de la existencia está apartada como pérdida de producción por aprobar. Apruébela o rechácela primero.',
      { articuloId },
    );
  }
}

/** Contar con pérdidas por aprobar las contaría dos veces: una como pérdida y otra como faltante del conteo. */
export class ConteoConPerdidasPorAprobar extends ReglaDeNegocioInfringida {
  readonly codigo = 'conteo_con_perdidas_por_aprobar';

  constructor() {
    super('La bodega tiene pérdidas de producción por aprobar: apruébelas o rechácelas antes del inventario físico.');
  }
}
