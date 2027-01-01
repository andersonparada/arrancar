import type { AsuetoEnRecibo } from '../../dominio/asuetos-de-comision-por-recalcular.js';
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

export interface ComisionesCambiadas {
  trabajadorId: string;
  /** Una de esas pagó el asueto de un día que esta planilla también paga. */
  mismoAsueto: boolean;
}

export interface LectorDeComisionesGuardadas {
  de(pedido: PedidoDeComisionesGuardadas): Promise<Map<string, ComisionesGuardadas>>;
  /** De la planilla, quienes ganan comisión y tienen otra aprobada o anulada desde que se calculó. */
  conComisionesCambiadas(planillaId: string, calculadaEn: Date): Promise<ComisionesCambiadas[]>;
  /** El asueto de comisión que los recibos de la planilla traen. */
  asuetosDeLaPlanilla(planillaId: string): Promise<AsuetoEnRecibo[]>;
}
