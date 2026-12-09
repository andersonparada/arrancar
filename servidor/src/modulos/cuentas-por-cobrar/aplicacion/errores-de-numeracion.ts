import { RecursoDuplicado, RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** La caja no existe o quien pregunta no la ve ni la tiene asignada: se responde igual para no revelar cuál es (§25.9). */
export class CajaNoEncontrada extends RecursoNoEncontrado {
  override readonly codigo: string = 'caja_no_encontrada';

  constructor() {
    super('La caja');
  }
}

/** Otra numeración, activa o no y de cualquier documento, ya usa ese prefijo: un número impreso nunca se repite (§25.2). */
export class PrefijoRepetido extends RecursoDuplicado {
  override readonly codigo: string = 'prefijo_repetido';

  constructor() {
    super('Ese prefijo ya lo usa otra numeración de control de la empresa, activa o no.', { campo: 'prefijo' });
  }
}

/** Ya hay una numeración activa para el mismo documento, forma y caja. */
export class NumeracionActivaRepetida extends RecursoDuplicado {
  override readonly codigo: string = 'numeracion_activa_repetida';

  constructor() {
    super('Ya hay una numeración de control activa para ese documento, forma y caja: inactívela o reemplácela.');
  }
}

/** Una numeración de ventas solo sirve a una forma de control; las formales numera el certificador (§25.1). */
export class NumeracionDeFormaFormal extends ReglaDeNegocioInfringida {
  readonly codigo = 'numeracion_de_forma_formal';

  constructor() {
    super('Una forma formal no lleva numeración de control: la serie y el número los da el certificador.');
  }
}

/** El número inicial no es entero de 1 a 9 999 999 o está por debajo del que ya corresponde. */
export class NumeroInicialNoPermitido extends DatoInvalido {
  readonly codigo = 'numero_inicial_no_permitido';
}
