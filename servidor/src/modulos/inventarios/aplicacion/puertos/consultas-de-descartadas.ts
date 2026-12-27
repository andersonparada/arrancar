import type { DescartadasDto, FiltrosDeDescartadas, LineaDescartadaDto } from '../dto/descartadas.dto.js';

/** Una línea descartada tal como sale de la base: el dinero en centavos. */
export type FilaDescartada = Omit<LineaDescartadaDto, 'costo' | 'monto' | 'sinCausa'> & {
  costoCentavos: bigint;
  montoCentavos: bigint | null;
  quitoLaMarca: boolean;
};

/** Los descartes y restos vigentes de documentos vigentes, lo descartado más reciente primero. */
export interface ConsultasDeDescartadas {
  listar(filtros: FiltrosDeDescartadas): Promise<{ filas: FilaDescartada[]; total: number }>;
  /** Los proveedores con algo descartado, con su nombre más reciente y por nombre. */
  proveedores(): Promise<DescartadasDto['proveedores']>;
}
