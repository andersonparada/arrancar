import type { ProductoHecho } from '../../dominio/reportes/costo-y-margen.js';
import type { IngredienteGastado, LoteHecho } from '../../dominio/reportes/esperado-contra-real.js';
import type { DatosDelEstadoDeCosto } from '../../dominio/reportes/estado-de-costo.js';

export interface PeriodoDeReporte {
  /** `AAAA-MM-DD`, ambos inclusive. */
  desde: string;
  hasta: string;
}

/** Lo que leen los reportes, con la seguridad por bodega de quien pregunta. */
export interface ConsultasDeReportes {
  /** Los productos con receta y lo que sus lotes terminados hicieron en el período, en la unidad base. */
  productos(periodo: PeriodoDeReporte): Promise<ProductoHecho[]>;
  lotes(periodo: PeriodoDeReporte): Promise<LoteHecho[]>;
  ingredientes(periodo: PeriodoDeReporte): Promise<IngredienteGastado[]>;
  estadoDeCosto(periodo: PeriodoDeReporte): Promise<Omit<DatosDelEstadoDeCosto, 'conVentas'>>;
}
