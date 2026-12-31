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

/** La factura ya está certificada: lo que no cuadra no se arregla cambiando cantidades. */
export class TotalCertificadoNoCuadra extends ReglaDeNegocioInfringida {
  readonly codigo = 'total_certificado_no_cuadra';

  constructor(anotadoEnCentavos: number, vendidoEnCentavos: number) {
    super(
      `La factura ya está certificada, pero en el Libro de ventas suma Q${deCentavos(anotadoEnCentavos)} y la venta Q${deCentavos(vendidoEnCentavos)}: no se registró. No la emita otra vez; avise a soporte con este mensaje.`,
    );
  }
}

/** La cambiaria lleva sus abonos por lo fiado: sin saldo no hay ninguno. */
export class CambiariaSinSaldo extends DatoInvalido {
  readonly codigo = 'cambiaria_sin_saldo';

  constructor() {
    super('Con factura cambiaria algo debe quedar fiado: cobre menos y deje el resto al crédito.');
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

export class FacturaRechazadaPorLaSat extends ReglaDeNegocioInfringida {
  readonly codigo = 'factura_rechazada_por_la_sat';

  constructor() {
    super('La SAT rechazó la factura de esta venta: emita primero la factura que la sustituye.');
  }
}

export class NoHayQueSustituir extends ReglaDeNegocioInfringida {
  readonly codigo = 'no_hay_que_sustituir';

  constructor() {
    super('Solo se sustituye la factura que la SAT rechazó, de una venta vigente y sin notas ni devoluciones.');
  }
}

export class SustitucionFueraDelMes extends ReglaDeNegocioInfringida {
  readonly codigo = 'sustitucion_fuera_del_mes';

  constructor(dias: number) {
    super(
      `La factura rechazada es de otro mes y ya pasaron más de ${dias} días: consúltelo con su contador antes de emitir la sustituta.`,
    );
  }
}

export class NoHayRechazoQueDescartar extends ReglaDeNegocioInfringida {
  readonly codigo = 'no_hay_rechazo_que_descartar';

  constructor() {
    super('No hay nada rechazado por atender: vuelva a cargar la venta.');
  }
}
