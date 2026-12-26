import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';
import { quienesNoTienenCuenta } from './mensaje-sin-cuenta.js';

/** El recibo ya tiene un pago vigente: se paga entero y una sola vez. */
export class ReciboYaPagado extends ReglaDeNegocioInfringida {
  readonly codigo = 'recibo_ya_pagado';

  constructor() {
    super('Uno de los recibos ya está pagado: anule su pago antes de pagarlo otra vez.');
  }
}

/** El recibo no se puede pagar: su planilla no está aprobada, ya no vale o no tiene nada que pagar. */
export class ReciboNoPagable extends ReglaDeNegocioInfringida {
  readonly codigo = 'recibo_no_pagable';

  constructor(motivo: string) {
    super(`No se puede pagar el recibo: ${motivo}`);
  }
}

/** El pago pide al menos un recibo y ninguno repetido. */
export class RecibosDelPagoInvalidos extends DatoInvalido {
  readonly codigo = 'recibos_del_pago_invalidos';
}

/** Para transferir hace falta la cuenta bancaria de cada persona: se nombran todas las que faltan. */
export class ReciboSinCuentaBancaria extends ReglaDeNegocioInfringida {
  readonly codigo = 'recibo_sin_cuenta_bancaria';

  constructor(nombres: readonly string[]) {
    super(quienesNoTienenCuenta(nombres));
  }
}

/** Con Bancos activo la empresa paga por banco: el pago en efectivo sin banco es solo para quien no lo usa (P-5). */
export class PagoSinBancoConBancosActivo extends ReglaDeNegocioInfringida {
  readonly codigo = 'pago_sin_banco_con_bancos_activo';

  constructor() {
    super('Bancos está activo: pague por transferencia, cheque o con un retiro de efectivo.');
  }
}

/** Los pagos por banco necesitan el módulo Bancos activo. */
export class RequiereBancos extends ReglaDeNegocioInfringida {
  readonly codigo = 'requiere_bancos';

  constructor() {
    super('Este pago necesita el módulo Bancos activo en la cuenta.');
  }
}

/** El pago mezcla recibos de localidades o grupos que el usuario no ve: otra persona con ese alcance debe hacerlo. */
export class PagoFueraDeAlcance extends ReglaDeNegocioInfringida {
  readonly codigo = 'pago_fuera_de_alcance';

  constructor() {
    super('El pago incluye recibos de localidades o grupos que usted no ve: pídale a quien los vea que lo haga.');
  }
}

/** Con el doble control de Bancos aplicable, quien aprobó la planilla no puede pagarla (S1, S16). */
export class QuienAproboNoPaga extends ReglaDeNegocioInfringida {
  readonly codigo = 'quien_aprobo_no_paga';

  constructor() {
    super(
      'Usted aprobó una de esas planillas y este pago pasa por el doble control de Bancos: que lo pague otra persona.',
    );
  }
}

/** El retiro no tiene saldo para repartir esos recibos. */
export class RetiroSinSaldo extends ReglaDeNegocioInfringida {
  readonly codigo = 'retiro_sin_saldo';

  constructor() {
    super('El retiro no alcanza para pagar esos recibos: lo repartido no puede pasar del monto retirado.');
  }
}

/** El retiro ya no está abierto: se liquidó o se anuló. */
export class RetiroNoAbierto extends ReglaDeNegocioInfringida {
  readonly codigo = 'retiro_no_abierto';

  constructor(estado: string) {
    super(`El retiro está ${estado}: solo un retiro abierto admite esta acción.`);
  }
}

/** Un retiro con pagos vigentes no se anula: se anulan antes esos pagos. */
export class RetiroConPagos extends ReglaDeNegocioInfringida {
  readonly codigo = 'retiro_con_pagos';

  constructor() {
    super('El retiro tiene pagos vigentes: anúlelos antes de anular el retiro.');
  }
}

/** No se liquida mientras haya efectivo repartido que nadie entregó: se entrega o se anula ese pago. */
export class RetiroConEntregasPendientes extends ReglaDeNegocioInfringida {
  readonly codigo = 'retiro_con_entregas_pendientes';

  constructor() {
    super('Hay recibos repartidos sin entregar: márquelos entregados o anule su pago antes de liquidar el retiro.');
  }
}

/** Lo devuelto y el faltante no suman lo que sobró del retiro. */
export class LiquidacionNoCuadra extends DatoInvalido {
  readonly codigo = 'liquidacion_no_cuadra';

  constructor() {
    super('Lo devuelto más el faltante debe ser igual a lo que sobró del retiro.');
  }
}

/** Un faltante exige su motivo. */
export class MotivoDeFaltanteObligatorio extends DatoInvalido {
  readonly codigo = 'motivo_de_faltante_obligatorio';

  constructor() {
    super('Escriba el motivo del faltante (de 10 a 300 caracteres).');
  }
}

/** Un faltante dice a dónde va: al custodio o como pérdida. */
export class DestinoDelFaltanteObligatorio extends DatoInvalido {
  readonly codigo = 'destino_del_faltante_obligatorio';

  constructor() {
    super('Diga a dónde va el faltante: al custodio o como pérdida.', { campo: 'destinoDelFaltante' });
  }
}

/** Solo el custodio del retiro marca la entrega del efectivo (S14). */
export class SoloElCustodioEntrega extends ReglaDeNegocioInfringida {
  readonly codigo = 'solo_el_custodio_entrega';

  constructor() {
    super('Solo el custodio del retiro puede marcar la entrega del efectivo.');
  }
}

/** El custodio no puede marcar las entregas: le falta el permiso de pagar o no ve los recibos que se reparten. */
export class CustodioSinAlcance extends ReglaDeNegocioInfringida {
  readonly codigo = 'custodio_sin_alcance';

  constructor() {
    super(
      'El custodio no podría marcar estas entregas: necesita el permiso de pagar planillas y ver las localidades y grupos de todos los recibos.',
    );
  }
}

/** La entrega no se puede marcar: el pago no es de un retiro, está anulado o el recibo ya se entregó. */
export class EntregaNoPosible extends ReglaDeNegocioInfringida {
  readonly codigo = 'entrega_no_posible';
}

/** El pago ya está anulado. */
export class PagoYaAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'pago_ya_anulado';

  constructor() {
    super('El pago ya está anulado.');
  }
}

/** Un pago con efectivo de un retiro liquidado no se anula: el retiro ya se cerró. */
export class PagoDeRetiroLiquidado extends ReglaDeNegocioInfringida {
  readonly codigo = 'pago_de_retiro_liquidado';

  constructor() {
    super('El retiro de ese pago ya está liquidado: no se puede anular el pago.');
  }
}

/** Bancos no deja cambiar un movimiento que respalda un pago o un retiro de planilla: se anula desde Planilla. */
export class MovimientoDePlanilla extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimiento_de_planilla';

  constructor() {
    super('Ese movimiento respalda un pago o un retiro de planilla: anúlelo desde Planilla.');
  }
}

/** Una anulación, liquidación o faltante sin motivo, o fuera del largo permitido. */
export class MotivoDePagoInvalido extends DatoInvalido {
  readonly codigo = 'motivo_de_pago_invalido';

  constructor() {
    super('Escriba el motivo (de 10 a 300 caracteres).');
  }
}

/** Sin banco se anota quién paga: el nombre de 3 a 150 caracteres. */
export class PagadorInvalido extends DatoInvalido {
  readonly codigo = 'pagador_invalido';

  constructor() {
    super('Escriba quién paga (de 3 a 150 caracteres).');
  }
}

/** Quien lleva el efectivo debe tener nombre: el de un usuario o uno escrito. */
export class CustodioInvalido extends DatoInvalido {
  readonly codigo = 'custodio_invalido';

  constructor(mensaje = 'Escriba quién lleva el efectivo o elija a un usuario (de 3 a 150 caracteres).') {
    super(mensaje);
  }
}

/** La fecha del pago o del retiro no es válida: mal escrita o futura. */
export class FechaDePagoInvalida extends DatoInvalido {
  readonly codigo = 'fecha_de_pago_invalida';

  constructor() {
    super('Escriba la fecha completa; no puede ser posterior a hoy.');
  }
}

/** El monto del retiro debe ser positivo. */
export class MontoDeRetiroInvalido extends DatoInvalido {
  readonly codigo = 'monto_de_retiro_invalido';

  constructor() {
    super('El monto del retiro debe ser mayor que cero.');
  }
}

/** Dejar un faltante al liquidar un retiro exige el permiso de anular pagos (S1, S16). */
export class FaltanteSinPermiso extends ReglaDeNegocioInfringida {
  readonly codigo = 'faltante_sin_permiso';

  constructor() {
    super('Liquidar un retiro con faltante exige el permiso de anular pagos de planilla.');
  }
}

/** El custodio no liquida con faltante su propio retiro: el efectivo que falta lo revisa otra persona (S1, S16). */
export class CustodioNoLiquidaFaltante extends ReglaDeNegocioInfringida {
  readonly codigo = 'custodio_no_liquida_faltante';

  constructor() {
    super('El custodio no puede liquidar con faltante el retiro que tuvo a su cargo: que lo haga otra persona.');
  }
}

/** El custodio no anula el retiro que tuvo a su cargo: lo anula otra persona (S1, S16). */
export class CustodioNoAnulaRetiro extends ReglaDeNegocioInfringida {
  readonly codigo = 'custodio_no_anula_retiro';

  constructor() {
    super('El custodio no puede anular el retiro que tuvo a su cargo: que lo anule otra persona.');
  }
}

/** Quien abrió el retiro con nota de débito no lo liquida con faltante: pudo sacar el efectivo en ventanilla (S1, S16). */
export class QuienAbrioNoLiquidaFaltante extends ReglaDeNegocioInfringida {
  readonly codigo = 'quien_abrio_no_liquida_faltante';

  constructor() {
    super(
      'Quien abrió el retiro con nota de débito no puede liquidarlo con faltante: que lo haga otra persona, o liquídelo devolviendo todo el sobrante.',
    );
  }
}

/** Quien abrió el retiro con nota de débito no lo anula: pudo sacar el efectivo en ventanilla (S1, S16). */
export class QuienAbrioNoAnulaRetiro extends ReglaDeNegocioInfringida {
  readonly codigo = 'quien_abrio_no_anula_retiro';

  constructor() {
    super('Quien abrió el retiro con nota de débito no puede anularlo: que lo anule otra persona.');
  }
}

/** Lo que se retira no pasa de lo aprobado y pendiente de pago (`planilla.retiros.tope`). */
export class RetiroPasaDelTope extends ReglaDeNegocioInfringida {
  readonly codigo = 'retiro_pasa_del_tope';

  constructor(mensaje?: string) {
    super(
      mensaje ??
        'El retiro pasa de lo que hay por pagar en planillas aprobadas, menos lo que otros retiros abiertos aún no reparten: apruebe primero la planilla.',
    );
  }
}
