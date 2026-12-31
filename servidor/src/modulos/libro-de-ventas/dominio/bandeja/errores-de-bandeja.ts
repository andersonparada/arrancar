import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** La fila ya no está pendiente (se registró, se descartó o está bloqueada): no se puede completar ni confirmar. */
export class DteNoEstaPendiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'dte_no_esta_pendiente';

  constructor(estado: string) {
    super(`El DTE está ${estado}: solo se completan y confirman los DTE pendientes.`);
  }
}

/** Solo se restaura un DTE descartado. */
export class DteNoEstaDescartado extends ReglaDeNegocioInfringida {
  readonly codigo = 'dte_no_esta_descartado';

  constructor() {
    super('Solo se restaura un DTE descartado.');
  }
}

/** El DTE se anuló en la SAT: no se registra. */
export class DteAnuladoEnLaSat extends ReglaDeNegocioInfringida {
  readonly codigo = 'dte_anulado_en_la_sat';

  constructor() {
    super('El DTE está anulado en la SAT: no se registra.');
  }
}

/** El DTE ya está registrado en otra empresa de la misma cuenta; se libera solo si esa empresa lo anula. */
export class DteRegistradoEnOtraEmpresa extends ReglaDeNegocioInfringida {
  readonly codigo = 'dte_registrado_en_otra_empresa';

  constructor() {
    super('Ese DTE ya está registrado en otra empresa de su cuenta.');
  }
}

/** El DTE es anterior a la fecha de inicio de la empresa: va como saldo inicial, no al libro. */
export class DteAnteriorALaFechaDeInicio extends ReglaDeNegocioInfringida {
  readonly codigo = 'dte_anterior_a_la_fecha_de_inicio';

  constructor() {
    super('El DTE es anterior a la fecha de inicio de la empresa: cárguelo como saldo inicial.');
  }
}

/** Una factura especial que la empresa emitió es una compra: se registra en Libro de compras, no aquí. */
export class DteEsUnaCompra extends ReglaDeNegocioInfringida {
  readonly codigo = 'dte_es_una_compra';

  constructor() {
    super('Es una compra: regístrela en Libro de compras.');
  }
}

/** Falta el concepto de ingreso: no hay propuesta (la empresa no tiene conceptos activos) ni lo eligió el usuario. */
export class DteSinConcepto extends ReglaDeNegocioInfringida {
  readonly codigo = 'dte_sin_concepto';

  constructor() {
    super('Escoja el concepto de ingreso del DTE antes de registrarlo.');
  }
}

/** Una nota se registra con la factura que corrige. */
export class DteNotaSinFactura extends ReglaDeNegocioInfringida {
  readonly codigo = 'dte_nota_sin_factura';

  constructor() {
    super('Escoja la factura que corrige la nota; si es de un sistema anterior, regístrela con el formulario.');
  }
}

/** El cliente de un NIT nuevo se crea con lo que el usuario confirmó; sin eso, no se crea ninguno por su cuenta. */
export class ClienteNuevoSinConfirmar extends ReglaDeNegocioInfringida {
  readonly codigo = 'cliente_nuevo_sin_confirmar';

  constructor(nit: string) {
    super(`El NIT ${nit} no es de ningún cliente: escoja uno o confirme los datos para crearlo.`, { nit });
  }
}

/** Solo se asocia una factura a las notas. */
export class FacturaSoloEnNotas extends DatoInvalido {
  readonly codigo = 'factura_solo_en_notas';

  constructor() {
    super('Solo una nota de crédito, de débito o de abono lleva factura afectada.');
  }
}

/** Lo que el usuario completó no es coherente con el DTE. */
export class BorradorDeDteInvalido extends DatoInvalido {
  readonly codigo = 'borrador_de_dte_invalido';
}

/** El DTE de la bandeja trae montos en columnas que el mapa no conoce: se registra en el formulario, donde se ven. */
export class MontosEnColumnasDesconocidas extends ReglaDeNegocioInfringida {
  readonly codigo = 'montos_en_columnas_desconocidas';

  constructor(columnas: readonly string[]) {
    super(
      `El archivo trae montos en columnas que el sistema no conoce (${columnas.join(', ')}): registre este DTE con el formulario.`,
      { columnas },
    );
  }
}

/** El archivo no tiene las columnas que se necesitan: no es una consulta de DTE emitidos de la SAT. */
export class ArchivoDeLaSatNoReconocido extends DatoInvalido {
  readonly codigo = 'archivo_de_la_sat_no_reconocido';

  constructor(faltan: readonly string[], encontrados: readonly string[]) {
    super(`Al archivo le faltan columnas de la consulta de DTE emitidos: ${faltan.join(', ')}.`, {
      faltan,
      encontrados,
    });
  }
}

/** La SAT rechazó ese DTE y el libro ya tiene la factura que lo sustituyó. */
export class DteSustituido extends ReglaDeNegocioInfringida {
  readonly codigo = 'dte_sustituido';

  constructor() {
    super('La SAT rechazó ese DTE y el libro ya tiene la factura que lo sustituyó: registrarlo duplicaría el ingreso.');
  }
}
