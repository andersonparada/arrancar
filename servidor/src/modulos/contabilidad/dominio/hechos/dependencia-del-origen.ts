import type { RolDeCuenta } from '../../../core/contratos/contabilidad.contratos.js';
import type { AvisoDelHecho, LineaPlanificada, OrigenDePartida } from './plan-de-hecho.js';
import type { HistoriaPedida } from './salidas-de-la-puente.js';

/**
 * Lo que cambia un lado de una partida (por omisión el Haber) según dónde quedó el documento de origen (decisión del
 * 2026-12-21, caso A/B/C). Las líneas de la partida llevan ese lado del caso A en el mismo ejercicio; aquí van los otros dos:
 * - el origen tiene partida vigente de un ejercicio anterior al de la fecha de efecto de la partida: `ejercicioAnterior`;
 * - la apertura recogió el origen (quedó `anterior_al_inicio`), o no se sabe dónde quedó: `recogidoPorLaApertura`.
 * Si el hecho del origen está pendiente o con error, la partida espera.
 */
export interface DependenciaDelOrigen {
  origen: OrigenDePartida;
  /**
   * Cuando el alta del origen no lleva su id en los datos (el cierre de depreciación): el evento y el dato con que se
   * busca. De varias altas cuenta la última, y cada una se confirma contra el origen exacto.
   */
  altaPorDato?: { evento: string; llave: string; valor: string };
  /** El lado que se reemplaza; las listas lo llevan completo. */
  lado?: 'debe' | 'haber';
  /**
   * Un cambio posterior al origen que volvió a cargar lo mismo (quitar la marca de inventario): si hubo uno antes de este
   * hecho, se compara con el último y no con el origen.
   */
  cambioPrevio?: { evento: string; llave: string; valor: string };
  /** En el mismo ejercicio, si el origen abonó la cuenta enlazada a este rol, estas líneas. */
  siElOrigenAbono?: { rol: RolDeCuenta; llave?: string; lineas: LineaPlanificada[] };
  /** Lo que el contador debe revisar cuando el origen resulta de un ejercicio anterior. */
  avisoDeEjercicioAnterior?: AvisoDelHecho;
  /**
   * De un ejercicio anterior solo se reemplazan las líneas de cuentas de resultados; las de balance se quedan.
   * `ejercicioAnterior` va línea por línea con el lado de la partida.
   */
  conservarBalance?: boolean;
  /**
   * Una salida de la puente (CT-ORI-g): se decide por dónde quedó la compra antes que por la fecha. Si la recogió la
   * apertura y el hecho es de antes de armarla, no hay partida; si no, va con la mayor entre su fecha y la de inicio.
   */
  decideLaFecha?: { momento: string | null };
  /**
   * Con la compra o la nota contabilizada en un año anterior, el reparto entre gasto, ajustes y otros ingresos sale de la
   * historia de la línea, en vez de `ejercicioAnterior`.
   */
  historia?: HistoriaPedida;
  ejercicioAnterior: LineaPlanificada[];
  recogidoPorLaApertura: LineaPlanificada[];
  /** Si la apertura recogió el origen y la partida se compensa: lo que queda escrito en el hecho sin partida. */
  motivoSiLaRecogioLaApertura?: string;
}
