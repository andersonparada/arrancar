import type { HallazgoDeSalida } from '../../../core/contratos/activos-fijos-puente.contratos.js';
import type { LineaPlanificada, OrigenDePartida } from './plan-de-hecho.js';

export type { HallazgoDeSalida };

/** El origen de las partidas propias de un costo de la puente: una por costo, buscada por el costo raíz (CT-ORI-g). */
export const RECURSO_DE_CLASIFICACION_DE_COSTOS = 'activos-fijos.clasificacion-de-costos';

/**
 * Una partida que saca costo de la puente y va a gasto: si le falta el concepto, el hecho espera; si su vuelta ya cerró
 * el costo, no se asienta.
 */
export interface SalidaDePuente {
  /** `descarteId`, o el costo raíz del bien de control. */
  clave: string;
  /** Con qué evento se reconoce su vuelta. */
  vuelta: HallazgoDeSalida;
}

/** Lo que hace falta para repartir una salida entre gasto, ajustes y otros ingresos según la historia de la línea. */
export interface HistoriaPedida {
  lineaId: string;
  montoCentavos: number;
  ivaNoAcreditableCentavos: number;
  esNota: boolean;
  /** Solo en una nota: la emisión de la factura que corrige. */
  emisionDeLaFactura: string | null;
}

/** Una partida que deshace una salida de la puente (devolver una línea o anular un costo); la arma quien la procesa. */
export interface VueltaDePuente {
  /** De quién es la partida de la salida: el documento (descartes) o el costo. */
  origen: OrigenDePartida;
  salida: HallazgoDeSalida;
  clave: string;
  /** La compra de la que salió; `null` en un costo manual. */
  compra: { documentoId: string; lineaId: string; esNota: boolean } | null;
  /**
   * `true` en descartes y bienes de control: la fecha y la omisión se deciden por dónde quedó la compra. `false` en la
   * nota sin marca, que sigue la regla de siempre.
   */
  decideLaFecha: boolean;
  /**
   * El lado de la salida que fue a resultados (o a la transitoria); el otro es la puente o la contrapartida. `ambos` si
   * la salida no tocó la puente (un resto de compra cuyo costo ya estaba en el gasto).
   */
  lado: 'debe' | 'haber' | 'ambos';
  /** La vuelta de una salida que no llevó partida porque la apertura ya la traía. */
  sinPartida: LineaPlanificada[] | null;
}
