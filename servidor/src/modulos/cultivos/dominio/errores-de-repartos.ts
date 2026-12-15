import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del reparto no cumple sus reglas. */
export class RepartoInvalido extends DatoInvalido {
  readonly codigo = 'reparto_invalido';
}

/** Ya hay un reparto vigente de esa localidad y ese mes (o su reparto de cierre). */
export class RepartoRepetido extends ReglaDeNegocioInfringida {
  readonly codigo = 'reparto_repetido';

  constructor() {
    super('Ya hay un reparto vigente de esa localidad en ese mes. Anúlelo si quiere repartir otra vez.');
  }
}

/** Lo que se quiere repartir pasa de lo que hay en la bolsa; el mensaje no dice cuánto hay (sin montos). */
export class BolsaSinSaldo extends ReglaDeNegocioInfringida {
  readonly codigo = 'bolsa_sin_saldo';

  constructor(mensaje = 'La bolsa común de la localidad no tiene saldo para repartir esa cantidad.') {
    super(mensaje);
  }
}

/** El reparto ya estaba anulado. */
export class RepartoYaAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'reparto_ya_anulado';

  constructor() {
    super('El reparto ya está anulado.');
  }
}

/** Un reparto no se registra para un mes que todavía no empieza. */
export class RepartoDeMesFuturo extends ReglaDeNegocioInfringida {
  readonly codigo = 'reparto_de_mes_futuro';

  constructor() {
    super('No se reparte un mes que todavía no ha empezado.');
  }
}
