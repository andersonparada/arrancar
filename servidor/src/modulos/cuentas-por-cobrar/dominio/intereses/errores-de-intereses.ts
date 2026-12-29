import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** La empresa no ha encendido el interés por mora. */
export class InteresesApagados extends ReglaDeNegocioInfringida {
  readonly codigo = 'intereses_apagados';
}

/** Sin la tasa de referencia del banco central (dato, fuente y fecha) no hay tope que aplicar. */
export class FaltaLaTasaDeReferencia extends ReglaDeNegocioInfringida {
  readonly codigo = 'falta_la_tasa_de_referencia';
}

export class AvisoSinAceptar extends DatoInvalido {
  readonly codigo = 'aviso_de_intereses_sin_aceptar';
}

/** Más del factor por el promedio bancario: límite del sistema por el riesgo de usura, que la empresa no puede saltarse. */
export class TasaBloqueada extends ReglaDeNegocioInfringida {
  readonly codigo = 'tasa_de_mora_bloqueada';
}

export class FaltaElMotivoDeLaTasa extends DatoInvalido {
  readonly codigo = 'falta_el_motivo_de_la_tasa';
}

/** El pacto no cumple lo que pide: fecha, cliente, documento firmado. */
export class PactoInvalido extends DatoInvalido {
  readonly codigo = 'pacto_de_interes_invalido';
}

/** A un trabajador no se le cobra interés (decisión del diseño; en anticipos de salario lo prohíbe la ley). */
export class ClienteEsTrabajador extends ReglaDeNegocioInfringida {
  readonly codigo = 'interes_a_trabajador';
}

/** El documento que se liga no sirve para cobrar el interés de esos cargos. */
export class DocumentoDeInteresInvalido extends DatoInvalido {
  readonly codigo = 'documento_de_interes_invalido';
}

export class ImporteDeInteresInvalido extends DatoInvalido {
  readonly codigo = 'importe_de_interes_invalido';
}

/** Se documenta o condona a lo sumo el interés pendiente. */
export class InteresExcedeLoPendiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'interes_excede_lo_pendiente';
}
