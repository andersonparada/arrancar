import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

const mesYAnio = (periodo: string): string => `${periodo.slice(5, 7)}/${periodo.slice(0, 4)}`;

/** Todavía ningún movimiento usó el método: se elige, no se cambia (no hace falta autorización de la SAT). */
export class MetodoSinFijar extends ReglaDeNegocioInfringida {
  readonly codigo = 'metodo_sin_fijar';

  constructor() {
    super(
      'Ningún movimiento ha usado el método de costeo todavía: elíjalo en la política de costeo, sin autorización.',
    );
  }
}

/** Faltan o no valen el número y la fecha de la autorización de la SAT. */
export class CambioDeMetodoSinAutorizacion extends DatoInvalido {
  readonly codigo = 'cambio_de_metodo_sin_autorizacion';

  constructor(motivo = 'Para cambiar el método escriba el número y la fecha de la autorización de la SAT.') {
    super(motivo);
  }
}

/** El método pedido es el que ya rige. */
export class MetodoSinCambio extends ReglaDeNegocioInfringida {
  readonly codigo = 'metodo_sin_cambio';

  constructor() {
    super('El método pedido ya es el que rige: no hay nada que cambiar.');
  }
}

/** Ya hay un método que rige desde esa fecha o desde una posterior: el cambio nuevo tendría que regir antes. */
export class CambioDeMetodoNoPosterior extends ReglaDeNegocioInfringida {
  readonly codigo = 'cambio_de_metodo_no_posterior';

  constructor(vigenteDesde: string, desde: string) {
    super(
      `El método ya cambió y rige desde el ${vigenteDesde}; el cambio nuevo regiría desde el ${desde}. Con esa autorización no se puede cambiar de nuevo.`,
      { vigenteDesde, desde },
    );
  }
}

/** Hay movimientos desde que rige el cambio y algún mes de ahí en adelante está cerrado: se reabre antes (INV-A15). */
export class CambioDeMetodoConMesesCerrados extends ReglaDeNegocioInfringida {
  readonly codigo = 'cambio_de_metodo_con_meses_cerrados';

  constructor(desde: string, meses: readonly string[]) {
    super(
      `El método nuevo rige desde el ${desde} y ya hay movimientos desde entonces: reabra los meses cerrados ${meses.map(mesYAnio).join(', ')} (del último hacia atrás) y registre el cambio de nuevo.`,
      { desde, meses: [...meses] },
    );
  }
}
