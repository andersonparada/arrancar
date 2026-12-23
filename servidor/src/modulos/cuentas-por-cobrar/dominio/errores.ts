import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/**
 * La cartera de la empresa está apagada y el documento que llega sería un hecho nuevo para ella (§24.8-A): Libro de
 * ventas no debería mandarlo. Solo se acepta una nota sobre una factura que ya está en la cartera.
 */
export class CarteraApagada extends ReglaDeNegocioInfringida {
  readonly codigo = 'cartera_apagada';

  constructor() {
    super('La cartera de clientes está apagada: encienda la cartera para registrar documentos por cobrar.');
  }
}

/** Por ahora la cartera solo lleva quetzales. */
export class SoloQuetzalesPorAhora extends DatoInvalido {
  readonly codigo = 'solo_quetzales_por_ahora';

  constructor() {
    super('La cartera de clientes solo lleva documentos en quetzales por ahora.');
  }
}

/** La nota apunta a una factura de otro cliente. */
export class NotaDeOtroCliente extends ReglaDeNegocioInfringida {
  readonly codigo = 'nota_de_otro_cliente';

  constructor() {
    super('La nota corrige una factura de otro cliente.');
  }
}

/** La nota cita una factura del libro que no está en la cartera. */
export class FacturaDeLaNotaNoRecibida extends ReglaDeNegocioInfringida {
  readonly codigo = 'factura_de_la_nota_no_recibida';

  constructor() {
    super('La factura que corrige la nota no está en la cartera de clientes.');
  }
}

/** Un documento que ya está en la cartera no se elimina del libro: se anula. */
export class DocumentoYaEnCartera extends ReglaDeNegocioInfringida {
  readonly codigo = 'documento_en_cartera';

  constructor(etiqueta: string) {
    super(`El documento ${etiqueta} ya está en la cartera de clientes: no se puede eliminar, anúlelo.`);
  }
}

/** Un cargo con cobros, notas aplicadas o castigos vigentes (o un abono con devoluciones) no se da de baja. */
export class CargoConMovimientos extends ReglaDeNegocioInfringida {
  readonly codigo = 'cargo_con_movimientos';

  constructor(etiqueta: string) {
    super(
      `El documento ${etiqueta} tiene cobros, notas aplicadas, castigos o devoluciones vigentes: deshágalos primero.`,
    );
  }
}

/** Lo que impide anular una factura ingresada desde «sin auxiliar»: sus cobros y notas se sueltan solos. */
export class CargoIngresadoConMovimientos extends CargoConMovimientos {
  constructor(etiqueta: string) {
    super(etiqueta);
    this.message = `El documento ${etiqueta} tiene retenciones descontadas, un castigo o una diferencia perdonada aparte: deshágalos primero.`;
  }
}

/** El vencimiento cae antes de la emisión. */
export class VencimientoInvalido extends DatoInvalido {
  readonly codigo = 'vencimiento_invalido';
}

/** Solo un cargo vigente tiene vencimiento y contraseña del cliente. */
export class DocumentoNoEditable extends ReglaDeNegocioInfringida {
  readonly codigo = 'documento_no_editable';
}

/** La contraseña del cliente que se quiere guardar no es válida. */
export class ContrasenaInvalida extends DatoInvalido {
  readonly codigo = 'contrasena_invalida';
}

/** Una misma contraseña no cubre documentos de clientes distintos. */
export class ContrasenaDeVariosClientes extends ReglaDeNegocioInfringida {
  readonly codigo = 'contrasena_de_varios_clientes';

  constructor() {
    super('Una contraseña del cliente solo puede cubrir documentos del mismo cliente.');
  }
}

/** Los días o el límite de crédito no son válidos. */
export class CondicionesDeCreditoInvalidas extends DatoInvalido {
  readonly codigo = 'condiciones_de_credito_invalidas';
}

/** Lo que se pide reemplazar con la factura no son comprobantes de control trasladables. */
export class CargosNoTrasladables extends ReglaDeNegocioInfringida {
  readonly codigo = 'cargos_no_trasladables';
}

export class TrasladoQueNoCuadra extends ReglaDeNegocioInfringida {
  readonly codigo = 'regularizacion_no_cuadra';

  constructor() {
    super('La suma de los comprobantes debe ser exactamente el total de la factura.');
  }
}

/** Un cargo castigado o ajustado no se traslada: primero se anula el castigo o el ajuste (§24.8-G). */
export class RegularizacionConCastigo extends ReglaDeNegocioInfringida {
  readonly codigo = 'regularizacion_con_castigo';

  constructor() {
    super('Anule primero el castigo, con su motivo.');
  }
}

export class CargoRegularizado extends ReglaDeNegocioInfringida {
  readonly codigo = 'cargo_regularizado';

  constructor(documento: string) {
    super(`La factura ${documento} reemplazó comprobantes de control: anule primero la regularización.`);
  }
}
