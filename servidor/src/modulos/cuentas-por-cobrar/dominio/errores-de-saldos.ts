import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** El recibo no tiene saldo a favor que aplicar o devolver: está anulado, rechazado o es de la cuenta de apertura. */
export class CobroSinSaldoAFavor extends ReglaDeNegocioInfringida {
  readonly codigo = 'cobro_sin_saldo_a_favor';

  constructor(numeroImpreso: string | null) {
    super(`El recibo ${numeroImpreso ?? 'sin número'} no tiene un saldo a favor que se pueda usar.`);
  }
}

/** El anticipo de un pedido sin entregar queda reservado para él: no se aplica, no se cruza ni se devuelve. */
export class AnticipoReservado extends ReglaDeNegocioInfringida {
  readonly codigo = 'anticipo_reservado';

  constructor(numeroDelPedido: string) {
    super(`Ese dinero es el anticipo del pedido ${numeroDelPedido}: se libera al entregarlo o al anularlo.`);
  }
}

export class SaldoAFavorInsuficiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_a_favor_insuficiente';

  constructor(etiqueta: string, libreCentavos: number) {
    super(`De ${etiqueta} solo quedan Q${deCentavos(libreCentavos)} a favor del cliente.`);
  }
}

export class CargoYaAplicadoPorEsteCobro extends DatoInvalido {
  readonly codigo = 'cargo_ya_aplicado_por_este_cobro';

  constructor(campo: string) {
    super('Este recibo ya tiene una aplicación vigente a ese documento: quítela y vuelva a aplicar con el total.', {
      campo,
    });
  }
}

/** El cruce es solo para pagar entre clases distintas; entre la misma clase se aplica normalmente. */
export class CruceInnecesario extends ReglaDeNegocioInfringida {
  readonly codigo = 'cruce_innecesario';

  constructor() {
    super('El recibo y el documento son de la misma clase: aplique el saldo a favor sin cruce.');
  }
}

export class CobroNoVigente extends ReglaDeNegocioInfringida {
  readonly codigo = 'cobro_no_vigente';

  constructor() {
    super('El cobro ya no está vigente.');
  }
}

export class CobroDeCaja extends ReglaDeNegocioInfringida {
  readonly codigo = 'cobro_de_caja';

  constructor() {
    super('Ese cobro entró por la caja: se anula desde su recibo.');
  }
}

export class CobroNoSeAnulaAqui extends ReglaDeNegocioInfringida {
  readonly codigo = 'cobro_no_se_anula_aqui';

  constructor() {
    super('Ese cobro pertenece a la carga inicial, a una tarjeta o a un pago de varios recibos: no se anula aquí.');
  }
}

export class CobroDepositado extends ReglaDeNegocioInfringida {
  readonly codigo = 'cobro_depositado';

  constructor() {
    super('El efectivo de ese recibo ya se depositó: anule primero el depósito.');
  }
}

export class CobroConDevoluciones extends ReglaDeNegocioInfringida {
  readonly codigo = 'cobro_con_devoluciones';

  constructor() {
    super('De ese recibo ya se devolvió saldo a favor: anule primero la devolución.');
  }
}

export class AnulacionDirectaSinSegundaPersona extends ReglaDeNegocioInfringida {
  readonly codigo = 'anulacion_directa_sin_segunda_persona';

  constructor() {
    super('Anular un cobro directo necesita la autorización de una segunda persona.');
  }
}

export class AnulacionDeUnDiaAnterior extends ReglaDeNegocioInfringida {
  readonly codigo = 'anulacion_de_un_dia_anterior';

  constructor() {
    super('Ese cobro directo es de un día anterior: anularlo necesita el permiso de anular pagos de turnos cerrados.');
  }
}

export class MontoDeAjusteInvalido extends DatoInvalido {
  readonly codigo = 'monto_de_ajuste_invalido';

  constructor(campo: string) {
    super('La diferencia a ajustar debe ser mayor que cero.', { campo });
  }
}

export class DiferenciaMenorSobreElTope extends ReglaDeNegocioInfringida {
  readonly codigo = 'diferencia_menor_sobre_el_tope';

  constructor(topeCentavos: number, ajustadoCentavos: number) {
    const antes = ajustadoCentavos > 0 ? ` (ya se ajustaron Q${deCentavos(ajustadoCentavos)})` : '';
    super(`La diferencia menor de un documento no pasa de Q${deCentavos(topeCentavos)}${antes}.`);
  }
}

export class AjusteMayorQueElSaldo extends ReglaDeNegocioInfringida {
  readonly codigo = 'ajuste_excede_el_saldo';

  constructor(etiqueta: string, saldoCentavos: number) {
    super(`El ajuste no puede pasar de lo que debe ${etiqueta} (Q${deCentavos(saldoCentavos)}).`);
  }
}

export class AjusteNoVigente extends ReglaDeNegocioInfringida {
  readonly codigo = 'ajuste_no_vigente';

  constructor() {
    super('El ajuste ya está anulado.');
  }
}

/** Una diferencia menor al cobrar es de un cargo que ese mismo cobro abona o retiene. */
export class AjusteDeCargoNoCobrado extends DatoInvalido {
  readonly codigo = 'ajuste_de_cargo_no_cobrado';

  constructor(indice: number) {
    super('La diferencia menor es de un documento que este cobro abona.', {
      campo: `diferenciasMenores.${indice}.cargoId`,
    });
  }
}

export class DevolucionSinOrigenes extends DatoInvalido {
  readonly codigo = 'devolucion_sin_origenes';

  constructor() {
    super('Elija de qué saldo a favor sale la devolución.', { campo: 'origenes' });
  }
}

export class OrigenDeDevolucionInvalido extends DatoInvalido {
  readonly codigo = 'origen_de_devolucion_invalido';

  constructor(indice: number) {
    super('Cada línea es un recibo o una nota de crédito del cliente, sin repetir y con un monto mayor que cero.', {
      campo: `origenes.${indice}`,
    });
  }
}

export class MedioDeDevolucionInvalido extends DatoInvalido {
  readonly codigo = 'medio_de_devolucion_invalido';

  constructor(mensaje: string, campo = 'medio') {
    super(mensaje, { campo });
  }
}

export class DevolucionEnEfectivoRequiereTurno extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_en_efectivo_requiere_turno';

  constructor() {
    super(
      'Con la caja encendida, el efectivo se devuelve desde un turno abierto y esa opción todavía no está disponible. ' +
        'Devuélvalo por otro medio o aplíquelo a otra factura.',
    );
  }
}

export class QuienRecibeObligatorio extends DatoInvalido {
  readonly codigo = 'recibido_por_obligatorio';

  constructor() {
    super('Escriba quién recibe el dinero.', { campo: 'recibidoPor' });
  }
}

/** El recibo se depositó (por el resto) después de la devolución en efectivo: primero se anula el depósito. */
export class DevolucionDeReciboDepositado extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_de_recibo_depositado';

  constructor() {
    super('Lo que quedaba de ese recibo ya se depositó: anule primero el depósito.');
  }
}

export class DevolucionDirectaSinSegundaPersona extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_directa_sin_segunda_persona';

  constructor(
    detalles?: DetallesParaAutorizar,
    mensaje = 'Devolver dinero de un cobro directo necesita la autorización de una persona distinta de quien lo cobró.',
  ) {
    super(mensaje, detalles);
  }
}

/** Lo que ve quien va a autorizar, y la acción que se pide. */
export interface DetallesParaAutorizar {
  accion: 'devolver_saldo_directo' | 'devolver_con_aprobacion';
  resumen: string;
  /** Quien registra es dueño y puede autorizarla él mismo, con su contraseña. */
  puedeElDueno?: boolean;
  /** Es dueño, pero así no puede solo: por qué. */
  avisoDelDueno?: string;
}

export class DevolucionRequiereOtraPersona extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_requiere_otra_persona';

  constructor(detalles: DetallesParaAutorizar) {
    super('Su empresa pide aprobación para este medio: otra persona tiene que autorizar la devolución.', detalles);
  }
}

export class DevolucionYaAnulada extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_ya_anulada';

  constructor() {
    super('La devolución ya está anulada.');
  }
}

/** Bancos quiere cambiar el cheque o la nota de una devolución: se anula desde Ventas y cobros. */
export class MovimientoDeUnaDevolucion extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimiento_de_una_devolucion';

  constructor(cambio: string) {
    super(`El movimiento es la devolución de un saldo a favor: no se puede ${cambio}; anúlela en Ventas y cobros.`);
  }
}

export class DevolucionConCargoMovido extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_con_cargo_movido';

  constructor(movimientos: readonly string[]) {
    super(`Lo devuelto ya tiene movimientos: ${movimientos.join(', ')}. Anúlelos primero.`);
  }
}

/** El dinero de una mercadería devuelta se deshace anulando esa devolución, no aparte. */
export class DevolucionDeMercaderia extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_de_mercaderia';

  constructor() {
    super('Ese dinero salió al devolver mercadería: anule la devolución de la venta.');
  }
}
