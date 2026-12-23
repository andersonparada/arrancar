import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** El medio de pago no es de los que admite la forma de cobro elegida. */
export class MedioDeCobroNoAdmitido extends DatoInvalido {
  readonly codigo = 'medio_de_cobro_no_admitido';

  constructor(forma: string) {
    super(`Ese medio no se admite en un cobro «${forma}».`, { campo: 'medio' });
  }
}

/** Con la caja encendida y Bancos activo, el cobro directo no existe: se usa la caja o un depósito. */
export class CobroDirectoNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'cobro_directo_no_disponible';

  constructor() {
    super('Con la caja y Bancos activos, el cobro se registra en la caja, con un depósito o con una nota de Bancos.');
  }
}

export class DatoDeCobroFaltante extends DatoInvalido {
  readonly codigo = 'dato_de_cobro_faltante';

  constructor(campo: string, mensaje: string) {
    super(mensaje, { campo });
  }
}

export class MontoDeCobroInvalido extends DatoInvalido {
  readonly codigo = 'monto_de_cobro_invalido';

  constructor(mensaje: string) {
    super(mensaje, { campo: 'monto' });
  }
}

export class CobroSinNada extends DatoInvalido {
  readonly codigo = 'cobro_sin_nada';

  constructor() {
    super('Un cobro «solo retenciones» necesita al menos una retención y no lleva dinero ni aplicaciones.', {
      campo: 'retenciones',
    });
  }
}

export class AplicacionesExcedenElCobro extends ReglaDeNegocioInfringida {
  readonly codigo = 'aplicacion_excede_el_cobro';

  constructor(cobroCentavos: number) {
    super(`Lo aplicado a los cargos no puede pasar de lo cobrado (Q${deCentavos(cobroCentavos)}).`);
  }
}

export class RetencionNoDisponible extends DatoInvalido {
  readonly codigo = 'retencion_no_disponible';

  constructor(indice: number) {
    super('Esa retención no está disponible: no existe, ya se descontó o es de otro cliente.', {
      campo: `retenciones.${indice}.retencionId`,
    });
  }
}

export class RetencionDeOtroCargo extends DatoInvalido {
  readonly codigo = 'retencion_sin_cargo_en_la_cartera';

  constructor(indice: number) {
    super('La retención es de un documento que no está en la cartera de este cliente.', {
      campo: `retenciones.${indice}.retencionId`,
    });
  }
}

export class RetencionNoCabeEnNingunCargo extends ReglaDeNegocioInfringida {
  readonly codigo = 'retencion_no_cabe_en_un_cargo';

  constructor(montoCentavos: number) {
    super(
      `La retención de Q${deCentavos(montoCentavos)} no cabe completa en ninguno de los cargos de esta factura. ` +
        'Quite parte de lo cobrado de uno y aplíquelo al otro para dejarle lugar.',
    );
  }
}

export class CargoSinDocumentoDeLibro extends DatoInvalido {
  readonly codigo = 'cargo_sin_documento_de_libro';

  constructor(indice: number) {
    super(
      'Solo se informa una retención sobre un documento del Libro de ventas o una factura o nota de débito de saldo inicial.',
      {
        campo: `retencionesNuevas.${indice}.cargoId`,
      },
    );
  }
}

export class RetencionMayorQueElSaldo extends ReglaDeNegocioInfringida {
  readonly codigo = 'retencion_excede_el_saldo';

  constructor(etiqueta: string, saldoCentavos: number) {
    super(`Lo cobrado y retenido de ${etiqueta} no puede pasar de su saldo (Q${deCentavos(saldoCentavos)}).`);
  }
}

export class NotaNoLigable extends ReglaDeNegocioInfringida {
  readonly codigo = 'nota_no_ligable';

  constructor() {
    super('La nota no existe, no es de crédito, no está vigente o no está marcada para Ventas y cobros.');
  }
}

export class NotaYaLigada extends ReglaDeNegocioInfringida {
  readonly codigo = 'nota_ya_ligada';

  constructor() {
    super('Esa nota de Bancos ya está ligada a otro cobro.');
  }
}

export class FechaDeCobroInvalida extends DatoInvalido {
  readonly codigo = 'fecha_de_cobro_invalida';

  constructor(minima: string | null) {
    super(
      minima === null
        ? 'La fecha del cobro no puede ser futura.'
        : `La fecha del cobro no puede ser futura ni anterior al ${minima}.`,
      { campo: 'fecha' },
    );
  }
}

export class BancosNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'bancos_no_disponible';

  constructor() {
    super('Esta forma de cobro necesita el módulo Bancos activo.');
  }
}

export class NumeracionNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'numeracion_no_disponible';

  constructor() {
    super('La empresa no tiene una numeración activa para los recibos de cobro.');
  }
}

export class NumeracionCambiada extends ReglaDeNegocioInfringida {
  readonly codigo = 'numeracion_cambiada';

  constructor() {
    super('La numeración cambió mientras se guardaba; intente de nuevo.');
  }
}

/**
 * Bancos quiere cambiar, anular, eliminar, reclasificar o desmarcar la nota de un cobro. Mientras no se pueda anular
 * un cobro, la nota de un cobro vigente no cambia: el dinero y la deuda del cliente dependen de ella.
 */
export class MovimientoDeUnCobro extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimiento_de_un_cobro';

  constructor(numeroImpreso: string | null, cambio: string) {
    super(
      `La nota de Bancos respalda el cobro ${numeroImpreso ?? 'sin número'} de Ventas y cobros: no se puede ${cambio} mientras ese cobro siga vigente.`,
    );
  }
}

export class LibroDeVentasNecesarioParaRetener extends ReglaDeNegocioInfringida {
  readonly codigo = 'libro_de_ventas_necesario';

  constructor() {
    super('Para informar o descontar una retención hace falta el módulo Libro de ventas.');
  }
}

/** Anular dejaría la retención como descontada sin su cobro: lo que depende de un módulo apagado no se hace a medias. */
export class LibroDeVentasNecesarioParaAnular extends ReglaDeNegocioInfringida {
  readonly codigo = 'libro_de_ventas_necesario';

  constructor() {
    super('Este cobro lleva retenciones. Para anularlo hace falta el módulo Libro de ventas.');
  }
}
