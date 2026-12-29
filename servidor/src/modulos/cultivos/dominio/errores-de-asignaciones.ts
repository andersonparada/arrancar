import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de la asignación no cumple sus reglas. */
export class AsignacionInvalida extends DatoInvalido {
  readonly codigo = 'asignacion_invalida';
}

/** El pago de jornales ya entró al ciclo por la labor: asignarlo contaría el jornal dos veces (§3.4, corrección 1). */
export class MovimientoDeJornalesNoAsignable extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimiento_de_jornales_no_asignable';

  constructor() {
    super('Este movimiento paga jornales que ya entraron al costo por las labores: no se asigna otra vez.');
  }
}

/** El documento es de una localidad y el destino es de otra. */
export class AsignacionDeOtraLocalidad extends ReglaDeNegocioInfringida {
  readonly codigo = 'asignacion_de_otra_localidad';

  constructor() {
    super('El documento es de otra localidad: solo se asigna a ciclos o a la bolsa de esa localidad.');
  }
}

/** El concepto de gasto o bancario está marcado como no asignable a producción (intereses, comisiones, administración). */
export class ConceptoNoAsignable extends ReglaDeNegocioInfringida {
  readonly codigo = 'concepto_no_asignable';

  constructor() {
    super('El concepto de este gasto está marcado como no asignable a la producción: queda como gasto del período.');
  }
}

/** Lo asignado de la línea o del movimiento pasaría de lo que costó. */
export class AsignacionMayorQueLaLinea extends ReglaDeNegocioInfringida {
  readonly codigo = 'asignacion_mayor_que_la_linea';

  constructor(detalles: { disponible: string }) {
    super(`La asignación pasa de lo que queda por asignar (${detalles.disponible}).`, detalles);
  }
}

/** La línea es de inventario o ya se capitalizó, o el documento o movimiento no admite asignarse. */
export class LineaNoAsignable extends ReglaDeNegocioInfringida {
  readonly codigo = 'linea_no_asignable';
}

/** La asignación ya estaba anulada. */
export class AsignacionYaAnulada extends ReglaDeNegocioInfringida {
  readonly codigo = 'asignacion_ya_anulada';

  constructor() {
    super('La asignación ya está anulada.');
  }
}

/** El documento del libro tiene costos asignados en Cultivos; sin nombrar el ciclo ni la localidad (S-1). */
export class DocumentoConAsignaciones extends ReglaDeNegocioInfringida {
  readonly codigo = 'documento_con_asignaciones';

  constructor() {
    super(
      'El documento tiene costos asignados en Cultivos, o ya contados en un saldo inicial; anule primero la asignación ' +
        'o deshaga la marca.',
    );
  }
}

/** Se quiere anotar la factura de un recibo cuya línea ya está en el costo de una siembra (FAC-LLEGA). */
export class LineaAsignadaAntesDeLaFactura extends ReglaDeNegocioInfringida {
  readonly codigo = 'linea_asignada_antes_de_la_factura';

  constructor() {
    super(
      'Una línea del recibo ya está cargada a una siembra con el IVA dentro. Quite la asignación, anote la factura y vuelva a asignarla.',
    );
  }
}

/** La línea ya tiene costos asignados en Cultivos: meterla al inventario contaría el costo dos veces. */
export class LineaConAsignaciones extends ReglaDeNegocioInfringida {
  readonly codigo = 'linea_con_asignaciones';

  constructor() {
    super(
      'La línea tiene costos asignados en Cultivos, o ya contados en un saldo inicial; anule primero la asignación o ' +
        'deshaga la marca para llevarla al inventario.',
    );
  }
}

/** El movimiento de Bancos tiene costos asignados en Cultivos. */
export class MovimientoConAsignaciones extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimiento_con_asignaciones';

  constructor() {
    super('El movimiento tiene costos asignados en Cultivos; anule primero la asignación.');
  }
}

/** Asignar una compra necesita el Libro de compras activo en la cuenta. */
export class RequiereLibroDeCompras extends ReglaDeNegocioInfringida {
  readonly codigo = 'requiere_libro_de_compras';

  constructor() {
    super('Asignar una compra necesita el módulo Libro de compras, que no está activo en esta cuenta.');
  }
}

/** Asignar un movimiento de Bancos necesita el módulo Bancos activo en la cuenta. */
export class RequiereBancos extends ReglaDeNegocioInfringida {
  readonly codigo = 'requiere_bancos';

  constructor() {
    super('Asignar un movimiento necesita el módulo Bancos, que no está activo en esta cuenta.');
  }
}
