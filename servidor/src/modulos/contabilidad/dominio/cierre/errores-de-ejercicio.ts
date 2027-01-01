import { ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';
import { etiquetaDeClave } from './calendario-de-cierre.js';
import type { ClaveDePeriodo } from '../periodo.js';

/** El período 13 no se reabre como un mes: lo reabre la reapertura del año, que anula sus partidas. */
export class UseReabrirEjercicio extends ReglaDeNegocioInfringida {
  readonly codigo = 'use_reabrir_ejercicio';

  constructor() {
    super('El período de cierre del ejercicio no se reabre como un mes: reabra el año.');
  }
}

export class EjercicioYaCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'ejercicio_ya_cerrado';

  constructor(ejercicio: number) {
    super(`El año ${ejercicio} ya está cerrado.`, { ejercicio });
  }
}

export class EjercicioSinTerminar extends ReglaDeNegocioInfringida {
  readonly codigo = 'ejercicio_sin_terminar';

  constructor(ejercicio: number) {
    super(`El año ${ejercicio} termina el 31 de diciembre: ciérrelo a partir del 1 de enero siguiente.`, { ejercicio });
  }
}

export class EjercicioAnteriorSinCerrar extends ReglaDeNegocioInfringida {
  readonly codigo = 'ejercicio_anterior_sin_cerrar';

  constructor(anterior: number) {
    super(`Cierre primero el año ${anterior}: los años se cierran en orden.`, { ejercicio: anterior });
  }
}

export class MesesSinCerrar extends ReglaDeNegocioInfringida {
  readonly codigo = 'meses_sin_cerrar';

  constructor(meses: readonly ClaveDePeriodo[]) {
    const lista = meses.map(etiquetaDeClave);
    super(`Faltan meses por cerrar: ${lista.join(', ')}.`, { periodos: lista });
  }
}

export class AperturaSinArmarParaCerrar extends ReglaDeNegocioInfringida {
  readonly codigo = 'apertura_sin_armar_para_cerrar';

  constructor() {
    super(
      'La apertura de la contabilidad no está armada: ármela en «Inicio de la contabilidad» antes de cerrar el año.',
    );
  }
}

export class PartidasDelCierreSinContabilizar extends ReglaDeNegocioInfringida {
  readonly codigo = 'partidas_del_cierre_sin_contabilizar';

  constructor(cantidad: number) {
    super(
      `Hay ${cantidad} partida(s) del período de cierre en borrador o por aprobar: contabilícelas o elimínelas antes.`,
      { cantidad },
    );
  }
}

export class FaltanEnlacesDelCierre extends ReglaDeNegocioInfringida {
  readonly codigo = 'faltan_enlaces_del_cierre';

  constructor(problemas: readonly string[]) {
    super(`Revise los enlaces contables antes de cerrar el año: ${problemas.join(' ')}`, { problemas: [...problemas] });
  }
}

export class EjercicioNoEstaCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'ejercicio_no_esta_cerrado';

  constructor(ejercicio: number) {
    super(`El año ${ejercicio} no está cerrado.`, { ejercicio });
  }
}

export class PendienteDeUnModuloEnElEjercicio extends ReglaDeNegocioInfringida {
  constructor(
    readonly codigo: string,
    mensaje: string,
  ) {
    super(mensaje);
  }
}
