import type { ProductoHecho } from '../../dominio/reportes/costo-y-margen.js';
import type { IngredienteGastado, LoteHecho } from '../../dominio/reportes/esperado-contra-real.js';
import type { DatosDelEstadoDeCosto } from '../../dominio/reportes/estado-de-costo.js';
import type { LoteAnotado } from './lotes-anotados.js';

export interface PeriodoDeReporte {
  /** `AAAA-MM-DD`, ambos inclusive. */
  desde: string;
  hasta: string;
}

export interface AlcanceDelEstadoDeCosto {
  /** Quien no las ve todas cuenta los traslados: para esa persona la mercadería sí entra y sale. */
  veTodasLasBodegas: boolean;
}

/** Lo que leen los reportes, con la seguridad por bodega de quien pregunta. */
export interface ConsultasDeReportes {
  /** Los productos con receta y lo que sus lotes terminados hicieron en el período, en la unidad base. */
  productos(periodo: PeriodoDeReporte): Promise<ProductoHecho[]>;
  lotes(periodo: PeriodoDeReporte): Promise<LoteHecho[]>;
  /** Los lotes terminados de varios productos, con lo que entró y salió de cada uno. */
  lotesDeVarios(periodo: PeriodoDeReporte): Promise<LoteAnotado[]>;
  ingredientes(periodo: PeriodoDeReporte): Promise<IngredienteGastado[]>;
  estadoDeCosto(
    periodo: PeriodoDeReporte,
    alcance: AlcanceDelEstadoDeCosto,
  ): Promise<Omit<DatosDelEstadoDeCosto, 'conVentas'>>;
}
