import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** La orden de otro módulo esperaba una cuenta en otra moneda: no se mezcla (diseño de Multimoneda §7.2 punto 6). */
export class MonedaDeLaCuentaDistinta extends ReglaDeNegocioInfringida {
  readonly codigo = 'moneda_de_la_cuenta_distinta';

  constructor(datos: { esperada: string; cuenta: string }) {
    super(`La cuenta es en ${datos.cuenta} y se esperaba una cuenta en ${datos.esperada}.`, datos);
  }
}

/** El tipo de cambio de su fecha aún no existe: no se emiten cheques posfechados en moneda extranjera (PU-11). */
export class PosfechadoEnMonedaExtranjera extends ReglaDeNegocioInfringida {
  readonly codigo = 'posfechado_en_moneda_extranjera';

  constructor(moneda: string) {
    super(
      `No se pueden emitir cheques posfechados en ${moneda}: el tipo de cambio de su fecha todavía no se conoce. Emítalo el día del cheque.`,
      { moneda },
    );
  }
}

/** Una transferencia entre monedas distintas necesita lo que entró a la cuenta destino. */
export class MontoDestinoObligatorio extends DatoInvalido {
  readonly codigo = 'monto_destino_obligatorio';

  constructor() {
    super('Escriba lo que entró a la cuenta destino: las dos cuentas son de monedas distintas.');
  }
}

/** Entre cuentas de la misma moneda lo que entra es lo que sale. */
export class MontoDestinoNoCoincide extends DatoInvalido {
  readonly codigo = 'monto_destino_no_coincide';

  constructor() {
    super('Las dos cuentas son de la misma moneda: lo que entra debe ser igual a lo que sale.');
  }
}

/** El tipo real de la conversión se aleja de la referencia del día más de lo normal: se confirma antes de guardar. */
export class TipoRealDistintoDeLaReferencia extends ReglaDeNegocioInfringida {
  readonly codigo = 'tipo_real_distinto_de_la_referencia';

  constructor(datos: { tipoReal: string | null; porcentaje: string }) {
    super(
      `Lo escrito se aleja ${datos.porcentaje} % de la referencia del día (más del 2 % permitido sin confirmar): revise los montos y confírmelo para continuar.`,
      datos,
    );
  }
}

/** Una transferencia entre monedas distintas no pasa por aprobación: la solicitud no guarda lo que entra al destino. */
export class TransferenciaEntreMonedasNoSeSolicita extends ReglaDeNegocioInfringida {
  readonly codigo = 'transferencia_entre_monedas_no_se_solicita';

  constructor() {
    super(
      'Una transferencia entre cuentas de monedas distintas no se puede enviar a aprobación. Pida que la registre alguien que no necesite aprobación o haga la conversión en dos pasos.',
    );
  }
}

/** La moneda del cheque no tiene sus letras en el catálogo: no se puede escribir el monto con letras (V-10). */
export class MonedaSinLetras extends ReglaDeNegocioInfringida {
  readonly codigo = 'moneda_sin_letras';

  constructor(moneda: string) {
    super(
      `La moneda ${moneda} no tiene escritas sus letras (singular y plural) en el catálogo: no se puede imprimir el monto.`,
      { moneda },
    );
  }
}
