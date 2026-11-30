import type { ConsumoPorDocumentarDto, FiltroDeConsumosPorDocumentar } from '../dto/consumo-por-documentar.dto.js';

/** Un consumo tal como sale de la base: sin los días, que calcula el caso de uso. */
export type ConsumoPorDocumentarCrudo = Omit<ConsumoPorDocumentarDto, 'diasSinDocumentar'>;

/** Lectura de los cargos con el concepto «Consumos de tarjeta por documentar»; se llama dentro de la unidad de trabajo. */
export interface ConsultasDeConsumosPorDocumentar {
  /** Solo los vigentes (sin anular ni revertir), del más antiguo al más reciente. */
  listar(filtro: FiltroDeConsumosPorDocumentar): Promise<ConsumoPorDocumentarCrudo[]>;
}
