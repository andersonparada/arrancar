import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

export class TotalDeFacturaNoCuadra extends DatoInvalido {
  readonly codigo = 'total_de_factura_no_cuadra';

  constructor(escritoEnCentavos: number, calculadoEnCentavos: number) {
    super(
      `El total escrito (Q${deCentavos(escritoEnCentavos)}) no es el que suman las líneas (Q${deCentavos(calculadoEnCentavos)}): revise cantidades, precios y descuentos.`,
    );
  }
}

/** La factura cambiaria deja un saldo por cobrar: no existe de contado. */
export class FacturaCambiariaDeContado extends DatoInvalido {
  readonly codigo = 'factura_cambiaria_de_contado';

  constructor() {
    super('La factura cambiaria solo se usa al crédito o mixta, no de contado.');
  }
}

export class CobroSobreElNetoDeRetencion extends ReglaDeNegocioInfringida {
  readonly codigo = 'cobro_sobre_el_neto_de_retencion';

  constructor(netoEnCentavos: number) {
    super(
      `Este cliente le retiene: cobre como máximo Q${deCentavos(netoEnCentavos)}. Registre la venta al crédito y cobre desde «Cobrar», donde se anota la retención.`,
    );
  }
}

export class PedidoDeContadoConRetencion extends ReglaDeNegocioInfringida {
  readonly codigo = 'pedido_de_contado_con_retencion';

  constructor() {
    super(
      'Este cliente le retiene y de contado habría que cobrarle el total al entregar: tome el pedido mixto o al crédito y cobre el resto desde «Cobrar», donde se anota la retención.',
    );
  }
}
