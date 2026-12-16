import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** La producción esperada de un coproducto no cumple sus reglas. */
export class ProduccionEsperadaInvalida extends DatoInvalido {
  readonly codigo = 'produccion_esperada_invalida';
}

/** La empresa pidió no cosechar sin la producción esperada del ciclo y falta (`cultivos.cosechas.sin_produccion_esperada`). */
export class ProduccionEsperadaFaltante extends ReglaDeNegocioInfringida {
  readonly codigo = 'produccion_esperada_faltante';

  constructor() {
    super(
      'Anote la producción esperada del ciclo (la del producto principal y la de cada coproducto) antes de registrar la cosecha: la empresa pidió no cosechar sin ella.',
    );
  }
}
