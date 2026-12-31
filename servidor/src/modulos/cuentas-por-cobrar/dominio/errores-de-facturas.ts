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

/** El IVA de un servicio nace al cobrarlo: en otro mes, lo decide el contador antes de emitir. */
export class ServicioSinCobrar extends ReglaDeNegocioInfringida {
  readonly codigo = 'servicio_sin_cobrar';

  constructor() {
    super(
      'Es un servicio que no se cobró en el mes en que se prestó y la factura sale en otro mes: consúltelo con su contador antes de emitirla.',
    );
  }
}

export class SustitutaEnCamino extends ReglaDeNegocioInfringida {
  readonly codigo = 'sustituta_en_camino';

  constructor() {
    super('La factura que la sustituye va en camino: espere la respuesta del certificador.');
  }
}

export class VentaCerradaSinFactura extends ReglaDeNegocioInfringida {
  readonly codigo = 'venta_cerrada_sin_factura';

  constructor() {
    super('La venta se cerró sin factura válida: ya no se anula ni se sustituye.');
  }
}

export class RechazadaConOtrosDocumentos extends ReglaDeNegocioInfringida {
  readonly codigo = 'rechazada_con_otros_documentos';

  constructor() {
    super(
      'La venta tiene notas o devoluciones y la factura rechazada no se puede anular ni sustituir: ciérrela con motivo.',
    );
  }
}

export class CierreSinSegundaPersona extends ReglaDeNegocioInfringida {
  readonly codigo = 'cierre_sin_segunda_persona';

  constructor() {
    super('El cierre sin factura lo autoriza otra persona.');
  }
}

export class NoHayRechazoQueDescartar extends ReglaDeNegocioInfringida {
  readonly codigo = 'no_hay_rechazo_que_descartar';

  constructor() {
    super('No hay nada rechazado por atender: vuelva a cargar la venta.');
  }
}
