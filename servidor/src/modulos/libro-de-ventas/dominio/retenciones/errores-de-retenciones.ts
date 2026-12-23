import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { mesEnLetras } from '../fechas-del-libro.js';

/** La retención ya está anulada: no se toca. */
export class RetencionAnulada extends ReglaDeNegocioInfringida {
  readonly codigo = 'retencion_anulada';

  constructor() {
    super('La retención está anulada.');
  }
}

/** El documento ya tiene una retención vigente con esa regla. */
export class RetencionRepetida extends ReglaDeNegocioInfringida {
  readonly codigo = 'retencion_repetida';

  constructor(regla: string) {
    super('Ese documento ya tiene una retención vigente con esa regla: ajústela o anúlela primero.', { regla });
  }
}

/** La cartera ya descontó la retención en un cobro: se quita la aplicación antes de anularla o ajustarla. */
export class RetencionAplicada extends ReglaDeNegocioInfringida {
  readonly codigo = 'retencion_aplicada';

  constructor() {
    super('La retención ya se descontó en un cobro: quite esa aplicación en Cuentas por cobrar antes.');
  }
}

/** La retención está amparada por una constancia: se anula la constancia (suelta sus retenciones) antes. */
export class RetencionConConstancia extends ReglaDeNegocioInfringida {
  readonly codigo = 'retencion_con_constancia';

  constructor() {
    super('La retención tiene constancia: anule la constancia antes de anular o ajustar la retención.');
  }
}

/** El documento del que se quiere informar una retención no es de un cliente (consumidor final) o no admite retenciones. */
export class DocumentoSinCliente extends DatoInvalido {
  readonly codigo = 'documento_sin_cliente';

  constructor() {
    super('Las retenciones las practica un cliente: el documento tiene que tener un cliente.');
  }
}

/** El documento es de un tipo que no admite retenciones informadas (factura especial recibida, nota de crédito, nota de abono, recibo). */
export class DocumentoNoAdmiteRetenciones extends ReglaDeNegocioInfringida {
  readonly codigo = 'documento_no_admite_retenciones';

  constructor() {
    super('Ese documento no admite retenciones: solo las facturas y las notas de débito.');
  }
}

/** La factura especial recibida la emite el comprador: sin cliente no se sabe quién retuvo. */
export class FacturaEspecialSinCliente extends DatoInvalido {
  readonly codigo = 'factura_especial_sin_cliente';

  constructor() {
    super('La factura especial la emite el comprador: escoja el cliente que la emitió.');
  }
}

/** Un monto o una base fuera de rango, o un dato de la retención que no cabe. */
export class RetencionInvalida extends DatoInvalido {
  readonly codigo = 'retencion_invalida';
}

/** Cambiar el monto exige decir por qué. */
export class MotivoDelAjusteObligatorio extends DatoInvalido {
  readonly codigo = 'motivo_del_ajuste_obligatorio';

  constructor() {
    super('Diga el motivo del ajuste (hasta 300 caracteres).');
  }
}

/** La suma de las retenciones no da el total de la constancia. */
export class ConstanciaNoCuadra extends ReglaDeNegocioInfringida {
  readonly codigo = 'constancia_no_cuadra';

  constructor(totalDeLasRetenciones: number, totalDeLaConstancia: number) {
    const diferencia = totalDeLaConstancia - totalDeLasRetenciones;
    super(
      `Las retenciones suman Q${deCentavos(totalDeLasRetenciones)} y la constancia dice Q${deCentavos(totalDeLaConstancia)}: hay una diferencia de Q${deCentavos(Math.abs(diferencia))}.`,
      { diferencia: deCentavos(diferencia) },
    );
  }
}

/** Una de las retenciones no puede amparar esta constancia (otro cliente, otro impuesto, ya tiene constancia, anulada…). */
export class RetencionesDeLaConstanciaInvalidas extends ReglaDeNegocioInfringida {
  readonly codigo = 'retenciones_de_la_constancia_invalidas';
}

/** Ya hay una constancia vigente de ese cliente con ese impuesto y número. */
export class ConstanciaRepetida extends ReglaDeNegocioInfringida {
  readonly codigo = 'constancia_repetida';

  constructor() {
    super('Ya existe una constancia vigente de ese cliente, con ese impuesto y ese número.');
  }
}

/** La constancia ya está anulada. */
export class ConstanciaAnulada extends ReglaDeNegocioInfringida {
  readonly codigo = 'constancia_anulada';

  constructor() {
    super('La constancia está anulada.');
  }
}

/** La constancia de una factura especial es el mismo documento: se anula anulando el documento. */
export class ConstanciaDeFacturaEspecial extends ReglaDeNegocioInfringida {
  readonly codigo = 'constancia_es_el_documento';

  constructor() {
    super('Esa constancia es la propia factura especial: anule o elimine el documento.');
  }
}

/** Los datos de la constancia no son válidos (número, fecha, total). */
export class ConstanciaInvalida extends DatoInvalido {
  readonly codigo = 'constancia_invalida';
}

/**
 * El mes en que quedaría la retención ya está declarado: sin elección se pregunta (`elegir`); escogido y con el control
 * encendido, hay que reabrirlo (`reabrir`). Nada se guarda.
 */
export class PeriodoDeAplicacionDeclarado extends ReglaDeNegocioInfringida {
  readonly codigo = 'periodo_de_aplicacion_declarado';

  constructor(periodo: string, detalles: { razon: 'elegir' | 'reabrir' } & Record<string, unknown>) {
    const mes = mesEnLetras(periodo);
    super(
      detalles.razon === 'elegir'
        ? `El período de ${mes} ya está declarado: elija en qué mes restar la retención.`
        : `Para restarla en ${mes}, primero reabra ese período. La constancia todavía no se guarda.`,
      { periodo, ...detalles },
    );
  }
}

/** El período al que se quiere pasar la retención ya está declarado (o no es un mes válido). */
export class PeriodoDeAplicacionInvalido extends DatoInvalido {
  readonly codigo = 'periodo_de_aplicacion_invalido';
}

/** Al ingresar la factura a la cartera, el cargo entró ya sin esta retención: subirla dejaría a la cartera de más. */
export class RetencionDescontadaAlIngresar extends ReglaDeNegocioInfringida {
  readonly codigo = 'retencion_descontada_al_ingresar';

  constructor() {
    super(
      'Esta retención ya se descontó al ingresar la factura a la cartera y no se puede subir: anúlela, ingrese lo que vuelve a «Por cobrar sin cartera» e infórmela de nuevo.',
    );
  }
}
