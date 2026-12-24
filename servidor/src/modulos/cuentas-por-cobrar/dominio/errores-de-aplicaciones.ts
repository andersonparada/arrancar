import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Solo un abono vigente se aplica a mano. */
export class NoEsAbonoConSaldo extends ReglaDeNegocioInfringida {
  readonly codigo = 'no_es_abono_con_saldo';

  constructor(etiqueta: string) {
    super(`El documento ${etiqueta} no es una nota de crédito o de abono vigente.`);
  }
}

/** Un dato de la aplicación que no cumple su regla; `detalles.campo` dice cuál (`aplicaciones.<i>.cargoId`...). */
abstract class DatoDeAplicacionInvalido extends DatoInvalido {
  constructor(mensaje: string, campo: string) {
    super(mensaje, { campo });
  }
}

/** Una nota de crédito o de abono corrige una factura: «Otro cargo» no la tiene (CXC-6d A). */
export class NotaSinFacturaQueCorregir extends DatoDeAplicacionInvalido {
  readonly codigo = 'nota_sin_factura_que_corregir';

  constructor(indice: number) {
    super(
      'Esta nota corrige una factura. Aplíquela a una factura o devuélvala al cliente.',
      `aplicaciones.${indice}.cargoId`,
    );
  }
}

export class CargoNoDisponible extends DatoDeAplicacionInvalido {
  readonly codigo = 'cargo_no_disponible';

  /** `etiqueta` es nula si el documento no existe en la empresa. */
  constructor(etiqueta: string | null, indice: number) {
    super(
      `El documento ${etiqueta ?? 'elegido'} no es un cargo vigente de este cliente.`,
      `aplicaciones.${indice}.cargoId`,
    );
  }
}

export class CargoRepetido extends DatoDeAplicacionInvalido {
  readonly codigo = 'cargo_repetido';

  constructor(indice: number) {
    super('Ese documento ya está en la lista: escriba un solo monto por documento.', `aplicaciones.${indice}.cargoId`);
  }
}

export class CargoYaAplicadoPorEsteAbono extends DatoDeAplicacionInvalido {
  readonly codigo = 'cargo_ya_aplicado_por_este_abono';

  constructor(indice: number) {
    super(
      'Este abono ya tiene una aplicación vigente a ese documento: quítela y vuelva a aplicar con el monto total.',
      `aplicaciones.${indice}.cargoId`,
    );
  }
}

export class MontoDeAplicacionInvalido extends DatoDeAplicacionInvalido {
  readonly codigo = 'monto_de_aplicacion_invalido';

  constructor(indice: number) {
    super('El monto a aplicar debe ser mayor que cero.', `aplicaciones.${indice}.monto`);
  }
}

export class AplicacionMayorQueElSaldo extends DatoDeAplicacionInvalido {
  readonly codigo = 'aplicacion_excede_el_saldo';

  constructor(etiqueta: string, saldoCentavos: number, indice: number) {
    super(`El documento ${etiqueta} solo debe Q${deCentavos(saldoCentavos)}.`, `aplicaciones.${indice}.monto`);
  }
}

export class AplicacionMayorQueElSaldoLibre extends ReglaDeNegocioInfringida {
  readonly codigo = 'aplicacion_excede_el_abono';

  constructor(etiqueta: string, libreCentavos: number) {
    super(`Lo aplicado pasa del saldo libre de ${etiqueta}: le quedan Q${deCentavos(libreCentavos)}.`);
  }
}

export class FechaDeAplicacionInvalida extends DatoInvalido {
  readonly codigo = 'fecha_de_aplicacion_invalida';

  constructor(
    minima: string,
    porque: string | null = null,
    mensaje = `La fecha de la aplicación no puede ser futura ni anterior al ${minima}${porque ? `: ${porque}` : ''}.`,
  ) {
    super(mensaje, { campo: 'fecha' });
  }
}

/** El motivo para quitar una aplicación falta o es muy largo. */
export class MotivoInvalido extends DatoInvalido {
  readonly codigo = 'motivo_invalido';

  constructor() {
    super('Escriba el motivo (hasta 300 caracteres).', { campo: 'motivo' });
  }
}

/** La aplicación ya no está vigente (se quitó antes o el abono se anuló). */
export class AplicacionNoVigente extends ReglaDeNegocioInfringida {
  readonly codigo = 'aplicacion_no_vigente';

  constructor() {
    super('La aplicación ya no está vigente.');
  }
}

/** La nota ya rebajó, en lo fiscal, la factura que corrige: esa aplicación no se quita ni se cambia de cargo. */
export class AplicacionAutomaticaNoSeQuita extends ReglaDeNegocioInfringida {
  readonly codigo = 'aplicacion_automatica_no_se_quita';

  constructor() {
    super('La nota rebaja la factura que corrige: esa aplicación no se puede quitar.');
  }
}

/** Un saldo fiscal no paga una venta de control ni al revés, salvo con un documento de cruce. */
export class ClasesDistintasSinCruce extends DatoDeAplicacionInvalido {
  readonly codigo = 'clases_distintas_sin_cruce';

  constructor(etiqueta: string, indice: number) {
    super(
      `El documento ${etiqueta} es de otra clase (fiscal o de control) que el abono: solo se cruzan con un documento de cruce.`,
      `aplicaciones.${indice}.cargoId`,
    );
  }
}

/** El corte pedido es una fecha futura. */
export class CorteFuturo extends DatoInvalido {
  readonly codigo = 'corte_futuro';

  constructor() {
    super('La fecha de corte no puede ser futura.', { campo: 'corte' });
  }
}
