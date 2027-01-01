import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** Qué se estaba pagando en otro módulo, para que el rechazo hable de eso y no de la salida. */
export type PagoEnOtroModulo = 'anticipo' | 'pago' | 'proveedor';

const REMEDIO_DEL_PAGO: Record<PagoEnOtroModulo, string> = {
  anticipo:
    'Pague el anticipo con fecha de hoy y revise en qué planilla se le descuenta: puede no entrar en la que ya está abierta.',
  pago: 'Registre el pago de la planilla con fecha de hoy y escriba qué día se entregó.',
  proveedor: 'Registre el pago con fecha de hoy y escriba en el motivo qué día salió el dinero.',
};

/** A la salida le falta un dato o le sobra uno que su destino no lleva. */
export class SalidaInvalida extends DatoInvalido {
  readonly codigo = 'salida_de_valores_invalida';

  constructor(campo: string, mensaje: string) {
    super(mensaje, { campo });
  }
}

/** No dice la cifra: quien cuenta a ciegas no debe poder averiguarla probando montos. */
export class EfectivoGuardadoInsuficiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'efectivo_guardado_insuficiente';

  constructor() {
    super('No hay tanto efectivo guardado en esa fecha.');
  }
}

/**
 * No alcanza en la fecha escrita porque lo de un pago anulado volvió después: no hay ninguna venta por anotar. Tampoco
 * dice la cifra.
 */
export class EfectivoDeUnPagoAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'efectivo_guardado_insuficiente';

  constructor(anuladoEl: string, hoy: string) {
    const [anio, mes, dia] = anuladoEl.split('-');
    const cuando = anuladoEl === hoy ? 'con fecha de hoy' : `con fecha ${dia}/${mes}/${anio}`;
    super(
      `No alcanza el efectivo guardado en esa fecha, porque el pago anulado volvió ${cuando}. No se registró nada. ` +
        'Anótelo con fecha de hoy y guarde el día en que se entregó.',
      { seAnotaHoy: true },
    );
  }
}

export class DineroYaContado extends ReglaDeNegocioInfringida {
  readonly codigo = 'dinero_ya_contado';

  constructor(fechaDelConteo: string, pagoQueSeHace?: PagoEnOtroModulo) {
    const [anio, mes, dia] = fechaDelConteo.split('-');
    const remedio = pagoQueSeHace
      ? REMEDIO_DEL_PAGO[pagoQueSeHace]
      : 'Anótela con fecha de hoy y escriba en el motivo qué día salió el dinero.';
    super(`Ese dinero ya se contó el ${dia}/${mes}/${anio}. ${remedio}`);
  }
}

export class MesDeSalidaCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'mes_de_salida_cerrado';

  constructor(pagoQueSeHace?: PagoEnOtroModulo) {
    const remedio = pagoQueSeHace
      ? REMEDIO_DEL_PAGO[pagoQueSeHace]
      : 'Regístrela con fecha de hoy y escriba en el motivo qué día salió el dinero.';
    super(`Ese mes ya se cerró. ${remedio}`);
  }
}

export class SalidaAlBancoConBancos extends ReglaDeNegocioInfringida {
  readonly codigo = 'salida_al_banco_con_bancos';

  constructor() {
    super('Lo que va al banco se registra en «Depositar efectivo».');
  }
}

export class BoletaRepetida extends ReglaDeNegocioInfringida {
  readonly codigo = 'boleta_repetida';

  constructor(numeroDeSalida: string) {
    super(`Esa boleta ya está en la salida ${numeroDeSalida}.`);
  }
}

export class ConceptoDeGastoNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'concepto_de_gasto_no_disponible';

  constructor() {
    super('Elija un concepto de gasto activo.');
  }
}

export class SalidaYaAnulada extends ReglaDeNegocioInfringida {
  readonly codigo = 'salida_ya_anulada';

  constructor() {
    super('Esa salida ya está anulada.');
  }
}

export class SalidaDePlanilla extends ReglaDeNegocioInfringida {
  readonly codigo = 'salida_de_planilla';

  constructor() {
    super('Esta salida pagó Planilla: anule el pago en Planilla.');
  }
}

export class SalidaDeProveedor extends ReglaDeNegocioInfringida {
  readonly codigo = 'salida_de_proveedor';

  constructor() {
    super('Esta salida pagó a un proveedor: anule el pago en Cuentas por pagar.');
  }
}

export class SalidaDeCompra extends ReglaDeNegocioInfringida {
  readonly codigo = 'salida_de_compra';

  constructor() {
    super('Esta salida pagó una factura: quite el pago en la factura.');
  }
}

export class SalidaDePlanillaSeAnulaHoy extends ReglaDeNegocioInfringida {
  readonly codigo = 'salida_de_planilla_se_anula_hoy';

  constructor() {
    super('Se pagó con el dinero guardado: anúlelo con fecha de hoy.');
  }
}

export class SalidaConClaveReutilizada extends ReglaDeNegocioInfringida {
  readonly codigo = 'clave_de_idempotencia_reutilizada';

  constructor() {
    super('Esa salida ya se envió con otros datos. Revise la lista antes de registrarla de nuevo.');
  }
}

/** Devolver lo de un pago anulado nunca se salta en silencio: el pago quedaría anulado y el dinero, afuera. */
export class SalidaDelPagoNoCoincide extends ReglaDeNegocioInfringida {
  readonly codigo = 'salida_del_pago_no_coincide';

  constructor() {
    super('No se encontró lo que salió del dinero guardado por este pago, o no coincide. No se anuló nada.');
  }
}

export class MesCerradoParaDevolver extends ReglaDeNegocioInfringida {
  readonly codigo = 'mes_de_salida_cerrado';

  constructor() {
    super('El mes de hoy ya se cerró: pida que lo reabran para anular este pago.');
  }
}
