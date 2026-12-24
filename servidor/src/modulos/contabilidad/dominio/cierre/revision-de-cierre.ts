import type { ClaveDePeriodo } from '../periodo.js';

/** `pide_motivo` exige que quien cierra escriba un motivo; `aviso` solo informa. */
export type NivelDeHallazgo = 'pide_motivo' | 'aviso';

/** Algo que la revisión encontró en el mes (§3.7 del diseño). */
export interface HallazgoDeCierre {
  /** Código propio: `cuadratura_con_diferencia`. */
  codigo: string;
  nivel: NivelDeHallazgo;
  /** Texto final para el usuario. */
  mensaje: string;
  /** El motivo que se sugiere al cerrar; quien cierra lo puede cambiar. */
  motivoPropuesto?: string;
}

/** Una cifra del mes, tal como se guarda con el cierre. */
export interface CifraDeCierre {
  clave: string;
  etiqueta: string;
  /** Dinero como texto con dos decimales, o un conteo. */
  valor: string;
}

/** Lo que se revisó de un mes: se guarda en el período al cerrar. */
export interface RevisionDeCierre {
  periodo: ClaveDePeriodo;
  hallazgos: HallazgoDeCierre[];
  cifras: CifraDeCierre[];
}

/** Si algún hallazgo pide motivo, cerrar lo exige. */
export const exigeMotivo = (hallazgos: readonly HallazgoDeCierre[]): boolean =>
  hallazgos.some(({ nivel }) => nivel === 'pide_motivo');
