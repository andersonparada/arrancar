import { DatoInvalido } from '../../core/compartido/dominio/errores.js';

/** Un embargo sin la medida con que se retiene en el finiquito: la lee quien registra de la orden, no se propone. */
export class DescuentoEnLaLiquidacionRequerido extends DatoInvalido {
  readonly codigo = 'descuento_en_la_liquidacion_requerido';

  constructor() {
    super('Elija cómo se retiene este embargo en el finiquito, según lo que dice la orden del juzgado.', {
      campo: 'enLaLiquidacion',
    });
  }
}

/** La medida en el finiquito es solo de los embargos. */
export class DescuentoEnLaLiquidacionSoloDeEmbargos extends DatoInvalido {
  readonly codigo = 'descuento_en_la_liquidacion_solo_de_embargos';

  constructor() {
    super('Lo que se retiene en el finiquito es solo de los embargos.', { campo: 'enLaLiquidacion' });
  }
}

/** El monto de la orden en el finiquito falta, sobra, vale 0 o pasa del total de la orden. */
export class DescuentoMontoEnLaLiquidacionInvalido extends DatoInvalido {
  readonly codigo = 'descuento_monto_en_la_liquidacion_invalido';

  constructor(mensaje: string) {
    super(mensaje, { campo: 'montoEnLaLiquidacion' });
  }
}

/** «Porcentaje de la orden» pide que la orden misma sea un porcentaje. */
export class DescuentoPorcentajeDeLaOrdenSinPorcentaje extends DatoInvalido {
  readonly codigo = 'descuento_porcentaje_de_la_orden_sin_porcentaje';

  constructor() {
    super('«Porcentaje de la orden» solo sirve cuando la orden se descuenta como porcentaje de la base.', {
      campo: 'enLaLiquidacion',
    });
  }
}

/** «Lo que falta del mes» pide una orden con tope por mes: sin cuota mensual no hay faltante que medir. */
export class DescuentoLoQueFaltaDelMesSinTopePorMes extends DatoInvalido {
  readonly codigo = 'descuento_lo_que_falta_del_mes_sin_tope_por_mes';

  constructor() {
    super('«Solo lo que falte de la cuota del mes» solo sirve cuando la orden se descuenta con tope por mes.', {
      campo: 'enLaLiquidacion',
    });
  }
}

/** Solo la orden de alimentos, y que alcance la liquidación, alcanza la indemnización (CT arts. 82 y 97). */
export class DescuentoIndemnizacionSoloDeAlimentos extends DatoInvalido {
  readonly codigo = 'descuento_indemnizacion_solo_de_alimentos';

  constructor() {
    super('Solo una orden de alimentos que alcanza la liquidación puede alcanzar la indemnización.', {
      campo: 'alcanzaIndemnizacion',
    });
  }
}
