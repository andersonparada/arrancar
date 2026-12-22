import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del descuento programado no cumple sus reglas (`docs/modulos/diseno-planilla.md` §3.10 y §23.3). */
export class DescuentoInvalido extends DatoInvalido {
  readonly codigo: string = 'descuento_invalido';
}

/**
 * Un embargo nuevo sin beneficiario: la orden siempre lo dice y el patrono, como depositario, debe probar cuánto entregó a
 * cada uno (CT arts. 96 y 97).
 */
export class EmbargoSinBeneficiario extends DescuentoInvalido {
  override readonly codigo = 'embargo_sin_beneficiario';

  constructor() {
    super('Elija quién recibe lo retenido: todo embargo tiene un beneficiario.');
  }
}

/** Un anticipo o una deuda con el patrono sin monto total: no se sabe cuándo dejar de descontar (CT art. 99). */
export class MontoTotalObligatorio extends ReglaDeNegocioInfringida {
  readonly codigo = 'monto_total_obligatorio';

  constructor() {
    super(
      'Un anticipo o una deuda con el patrono lleva el monto adeudado como monto total: sin él no se sabe cuándo dejar de descontar. Registre cada préstamo, vale o daño como un descuento propio.',
      { campo: 'montoTotal' },
    );
  }
}

/** Un descuento voluntario sin la autorización escrita del trabajador (CT art. 61). */
export class DescuentoSinAutorizacion extends DatoInvalido {
  readonly codigo = 'descuento_sin_autorizacion';

  constructor() {
    super(
      'Un préstamo, una cuota sindical o un descuento voluntario necesita la autorización escrita del trabajador (CT art. 61): confirme que la tiene.',
    );
  }
}

/** El concepto elegido no es de descuento ni tiene la naturaleza de la clase. */
export class ConceptoNoSirveParaElDescuento extends DatoInvalido {
  readonly codigo = 'concepto_no_sirve_para_el_descuento';

  constructor() {
    super('El concepto debe ser un descuento activo de la misma clase que el descuento programado.');
  }
}

/** El descuento ya descontó en planillas: no se edita ni se anula, solo se termina. */
export class DescuentoConAplicaciones extends ReglaDeNegocioInfringida {
  readonly codigo = 'descuento_con_aplicaciones';

  constructor() {
    super('El descuento ya se aplicó en planillas: no se puede editar ni anular, solo terminar.');
  }
}

/** El descuento no está vigente. */
export class DescuentoNoVigente extends ReglaDeNegocioInfringida {
  readonly codigo = 'descuento_no_vigente';

  constructor(estado: string) {
    super(`El descuento está ${estado}: solo se cambia uno vigente.`);
  }
}

/** Solo se reabre un descuento terminado. */
export class DescuentoNoTerminado extends ReglaDeNegocioInfringida {
  readonly codigo = 'descuento_no_terminado';

  constructor(estado: string) {
    super(`El descuento está ${estado}: solo se reabre uno terminado.`);
  }
}

/** El descuento ya está anulado. */
export class DescuentoYaAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'descuento_ya_anulado';

  constructor() {
    super('El descuento ya está anulado.');
  }
}

/** Un descuento terminado es un estado de cierre: no se anula (se anula la planilla que lo cerró o se registra un movimiento contrario). */
export class DescuentoYaTerminado extends ReglaDeNegocioInfringida {
  readonly codigo = 'descuento_ya_terminado';

  constructor() {
    super(
      'El descuento ya está terminado y no se anula: para corregirlo anule la planilla que lo cerró o registre un abono o un descuento nuevo.',
    );
  }
}

/** La persona no tiene relación laboral vigente en la fecha de inicio del descuento. */
export class TrabajadorSinCondicionParaElDescuento extends ReglaDeNegocioInfringida {
  readonly codigo = 'trabajador_sin_condicion_para_el_descuento';

  constructor() {
    super('La persona no tiene relación laboral vigente en la fecha de inicio: revise su ficha.');
  }
}

/** Un anticipo se registra por una persona con relación vigente y por un monto: lo demás va en el descuento. */
export class AnticipoInvalido extends DatoInvalido {
  readonly codigo = 'anticipo_invalido';
}

/** Un anticipo con su pago registrado no se corrige: el monto entregado ya salió; solo se termina o se anula. */
export class AnticipoPagadoNoSeCorrige extends ReglaDeNegocioInfringida {
  readonly codigo = 'anticipo_pagado_no_se_corrige';

  constructor() {
    super('Un anticipo con su pago registrado no se corrige: termínelo o anúlelo y registre otro.');
  }
}

/**
 * Un anticipo ya informado a Contabilidad no sube de monto: la cuenta por cobrar del trabajador quedaría con saldo
 * acreedor y el dinero nuevo no tendría su vale. Se registra como otro anticipo (CT art. 99; diseño de Planilla §34).
 */
export class AnticipoInformadoNoSube extends ReglaDeNegocioInfringida {
  readonly codigo = 'anticipo_informado_no_sube';

  constructor() {
    super(
      'No se sube el monto de un anticipo que ya se informó a Contabilidad: registre el dinero nuevo como otro anticipo, con su vale y su pago.',
    );
  }
}

/** Cambiaron descuentos (de alimentos, anticipos…) después de calcular: lo calculado ya no vale para aprobar. */
export class DescuentosCambiadosDespuesDeCalcular extends ReglaDeNegocioInfringida {
  readonly codigo = 'descuentos_cambiados_despues_de_calcular';

  /** @param personas quienes tienen una condonación o un reintegro sin tomar, entre los que ve quien aprueba. */
  constructor(personas: readonly string[] = []) {
    super(
      personas.length === 0
        ? 'Cambiaron los descuentos de la planilla después de calcularla. Vuelva a calcularla antes de aprobarla.'
        : `La condonación o el reintegro de ${personas.join(', ')} no está al día en la planilla. Vuelva a calcularla antes de aprobarla.`,
    );
  }
}

/** La suma de las líneas de un descuento en un finiquito pasa de su saldo (nunca se retiene más de lo que se debe). */
export class DescuentoSobreElSaldo extends ReglaDeNegocioInfringida {
  readonly codigo = 'descuento_sobre_el_saldo';

  constructor() {
    super(
      'En esta planilla se retiene de un descuento más de lo que se debe. Corrija los montos ajustados a mano o vuelva a calcularla.',
    );
  }
}

/** El anticipo ya tiene un movimiento de Bancos que no se puede anular desde aquí. */
export class AnticipoSinPagoRegistrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'anticipo_sin_pago_registrado';

  constructor() {
    super('Ese descuento no es un anticipo con su pago registrado en Planilla.');
  }
}

/** Anular un anticipo ya pagado revierte su pago en Bancos: pide el permiso de pagar anticipos. */
export class AnticiposSinPermiso extends DatoInvalido {
  readonly codigo = 'anticipos_sin_permiso';

  constructor() {
    super('Para anular un anticipo ya pagado necesita el permiso de pagar anticipos.');
  }
}

/** Escribir un embargo exige poder verlos (`planilla.embargos.ver`, P-14). */
export class EmbargosSinPermiso extends DatoInvalido {
  readonly codigo = 'embargos_sin_permiso';

  constructor() {
    super('Para registrar o cambiar un embargo necesita el permiso de ver embargos.');
  }
}

/** Solo un anticipo registrado «por pagar» se paga: el que ya se pagó o se anuló no. */
export class AnticipoNoEstaPorPagar extends ReglaDeNegocioInfringida {
  readonly codigo = 'anticipo_no_esta_por_pagar';

  constructor() {
    super('Ese anticipo no está por pagar.');
  }
}

/** Con la separación de funciones, quien registró el anticipo no lo paga: lo paga otra persona (CWE-duty). */
export class QuienRegistroNoPagaElAnticipo extends ReglaDeNegocioInfringida {
  readonly codigo = 'quien_registro_no_paga_el_anticipo';

  constructor() {
    super('Quien registró el anticipo no puede pagarlo: debe pagarlo otra persona con el permiso de pagar anticipos.');
  }
}

/** Con `bloquear`, quien registró o pagó el anticipo no lo condona: lo hace otra persona. */
export class QuienRegistroOPagoNoCondona extends ReglaDeNegocioInfringida {
  readonly codigo = 'quien_registro_o_pago_no_condona';

  constructor() {
    super('Quien registró o pagó el anticipo no puede condonar su saldo: debe hacerlo otra persona con el permiso.');
  }
}

/** Bajar el monto total por debajo de lo ya cobrado inventaría una condonación y un saldo negativo. */
export class MontoTotalMenorQueLoCobrado extends DatoInvalido {
  readonly codigo = 'monto_total_menor_que_lo_cobrado';

  constructor() {
    super('Lo ya cobrado supera el monto nuevo; anule primero el abono que sobra o registre un reintegro.', {
      campo: 'montoTotal',
    });
  }
}

/** Un anticipo o una deuda con el patrono vigente no se deja sin monto total: sería condonarlo sin el control (§31.5 2). */
export class MontoTotalNoSeQuita extends ReglaDeNegocioInfringida {
  readonly codigo = 'monto_total_no_se_quita';

  constructor() {
    super('No se quita el monto total de un anticipo o de una deuda con el patrono: bájelo (es condonar) o termínelo.');
  }
}

/** Con `planilla.descuentos.aumento_de_deuda = exigir_constancia`, subir la deuda pide el documento del aumento. */
export class AumentoDeDeudaSinConstancia extends DatoInvalido {
  readonly codigo = 'constancia_del_aumento_obligatoria';

  constructor() {
    super('Para subir la deuda, anote el número o la fecha del documento que respalda el aumento.', {
      campo: 'constanciaNumero',
    });
  }
}

/** El vale del período se acepta solo con `planilla.anticipos.vales_del_periodo` activada. */
export class ValesDelPeriodoApagados extends ReglaDeNegocioInfringida {
  readonly codigo = 'vales_del_periodo_apagados';

  constructor() {
    super('La empresa no tiene activados los vales del período.');
  }
}

/** Una deuda por daños no se vuelve otra cosa, ni al revés: la constancia prueba otra causa (CT art. 61). */
export class CambioDeSubtipoConDanos extends ReglaDeNegocioInfringida {
  readonly codigo = 'subtipo_de_danos_no_se_cambia';

  constructor() {
    super(
      'No se cambia una deuda por daños a otro tipo, ni al revés: anúlela por error de registro y cree la correcta',
      { campo: 'subtipoDeDeuda' },
    );
  }
}

/** Cambiar de qué es la deuda y el monto a la vez no deja saber qué pasó con cada cosa. */
export class CambioDeSubtipoConMonto extends ReglaDeNegocioInfringida {
  readonly codigo = 'subtipo_con_cambio_de_monto';

  constructor() {
    super('No cambie el monto total en la misma corrección que cambia de qué es la deuda.', { campo: 'montoTotal' });
  }
}

export class CausaDeAnulacionObligatoria extends DescuentoInvalido {
  override readonly codigo = 'causa_de_anulacion_obligatoria';

  constructor() {
    super('Elija por qué se anula: se registró por error o se le perdona al trabajador.', { campo: 'causa' });
  }
}

export class RegistroPorErrorSoloEnDeudas extends DescuentoInvalido {
  override readonly codigo = 'registro_por_error_solo_en_deudas';

  constructor() {
    super('Anular por error de registro solo aplica a una deuda con el patrono.', { campo: 'causa' });
  }
}

/** Con abonos, reintegros o condonaciones ya no se puede decir que se registró mal. */
export class RegistroPorErrorConMovimientos extends ReglaDeNegocioInfringida {
  readonly codigo = 'registro_por_error_con_movimientos';

  constructor() {
    super('La deuda ya tiene abonos, reintegros o condonaciones: no se puede anular por error de registro.');
  }
}
