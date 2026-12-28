import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del registro del día no cumple sus reglas (huevos, alimento u observaciones). */
export class RegistroDiarioInvalido extends DatoInvalido {
  readonly codigo = 'registro_diario_invalido';
}

/** Se anotaron huevos en un lote que ese día no tenía aves que pongan; `detalles.pollitas` dice cuántas pollitas tenía. */
export class LoteSinPonedoras extends ReglaDeNegocioInfringida {
  readonly codigo = 'lote_sin_ponedoras';
}
