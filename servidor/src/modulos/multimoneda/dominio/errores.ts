import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un módulo informó una partida que no es monetaria: solo se revalúan las partidas monetarias (§8.2). */
export class PartidaNoMonetaria extends ReglaDeNegocioInfringida {
  readonly codigo = 'partida_no_monetaria';

  constructor(descripcion: string) {
    super(`«${descripcion}» no es una partida monetaria: no se revalúa.`);
  }
}

/** Los hechos de una partida no cuadran (saldos, liquidaciones o monto original). */
export class PartidaIncoherente extends ReglaDeNegocioInfringida {
  readonly codigo = 'partida_incoherente';

  constructor(descripcion: string, motivo: string) {
    super(`Los datos de «${descripcion}» no cuadran: ${motivo}.`);
  }
}

/** Falta el tipo de cambio de un día que el cálculo necesita. */
export class TipoDeCierreFaltante extends ReglaDeNegocioInfringida {
  readonly codigo = 'tipo_de_cierre_faltante';

  constructor(moneda: string, fecha: string) {
    super(`No hay tipo de cambio de ${moneda} para el ${fecha}: no se puede calcular el diferencial.`, {
      moneda,
      fecha,
    });
  }
}

/** El mes pedido no tiene el formato `AAAA-MM`. */
export class MesInvalido extends DatoInvalido {
  readonly codigo = 'mes_invalido';

  constructor(mes: string) {
    super(`«${mes}» no es un mes válido: use AAAA-MM.`);
  }
}
