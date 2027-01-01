import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Lo que se pide devolver no se puede devolver así; el mensaje dice cómo seguir. */
export class DevolucionDeVentaInvalida extends DatoInvalido {
  readonly codigo = 'devolucion_de_venta_invalida';
}

export class CantidadMayorQueLoPorDevolver extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_mayor_que_lo_vendido';
}

/** La línea salió de varios lotes: falta decir cuánto vuelve de cada uno (`detalles` lista las salidas). */
export class FaltaElRepartoPorLote extends DatoInvalido {
  readonly codigo = 'falta_el_reparto_por_lote';
}

export class VentaNoSeDevuelve extends ReglaDeNegocioInfringida {
  readonly codigo = 'venta_no_se_devuelve';
}

/** Lo que sobraría pasa de lo que el cliente pagó en dinero de esa venta. */
export class DevolucionMayorQueLoPagado extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_mayor_que_lo_pagado';
}

/** Lo mismo, con una retención de por medio: la decide el contador. */
export class DevolucionConRetencion extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_con_retencion';
}

/** Queda dinero después de bajar la deuda y hay que decir si se entrega o queda a favor. */
export class FaltaElegirElDestinoDelSobrante extends DatoInvalido {
  readonly codigo = 'falta_el_destino_del_sobrante';
}

export class ElChequeAunNoSeConfirma extends ReglaDeNegocioInfringida {
  readonly codigo = 'cheque_sin_confirmar';

  constructor() {
    super('La venta se pagó con cheque: espere a que se cobre antes de entregar el dinero, o déjelo a favor.');
  }
}

export class VentaConDevoluciones extends ReglaDeNegocioInfringida {
  readonly codigo = 'venta_con_devoluciones';
}

export class DevolucionDeVentaYaAnulada extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_de_venta_ya_anulada';

  constructor() {
    super('Esta devolución ya está anulada.');
  }
}

export class DevolucionDeVentaNoSeAnula extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_de_venta_no_se_anula';
}

export class SaldoDeLaDevolucionUsado extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_de_la_devolucion_usado';

  constructor() {
    super('Lo que quedó a favor del cliente ya se usó: anule primero lo que se hizo con ese saldo.');
  }
}

export class FaltaElDestinoDeLoHecho extends DatoInvalido {
  readonly codigo = 'falta_destino_de_receta';
}

/** Anular la devolución dejaría sin factura lo que la del día no incluyó (D1-i). */
export class DevolucionEnFacturaDelDia extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_en_factura_del_dia';
}
