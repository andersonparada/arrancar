import type { HistoriaDeComisiones } from '../../dominio/calculo/periodo-ganado.js';
import type { Periodo } from '../../dominio/periodos-de-planilla.js';

/** Lo guardado del período en que se ganaron las comisiones; los asuetos los pone quien conoce el calendario. */
export type ComisionesGuardadas = Omit<HistoriaDeComisiones, 'asuetos'>;

export interface PedidoDeComisionesGuardadas {
  /** La planilla que se calcula: lo suyo no cuenta como ya pagado. */
  planillaId: string;
  trabajadorIds: string[];
  rango: Periodo;
}

export interface LectorDeComisionesGuardadas {
  de(pedido: PedidoDeComisionesGuardadas): Promise<Map<string, ComisionesGuardadas>>;
  /**
   * De quienes tienen en la planilla el asueto de comisión de un día que otra aprobó después de calcularla: pagarlo
   * ahora sería pagarlo dos veces.
   */
  conAsuetoPagadoDespues(planillaId: string, calculadaEn: Date): Promise<string[]>;
}
