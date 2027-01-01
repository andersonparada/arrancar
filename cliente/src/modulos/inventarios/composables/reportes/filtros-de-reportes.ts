/** Los filtros que puede tener un reporte; cada reporte usa solo algunos. */
export type CampoDeFiltro =
  | 'articuloId'
  | 'bodegaId'
  | 'categoriaId'
  | 'tipoDeInventario'
  | 'corte'
  | 'desde'
  | 'hasta'
  | 'anio'
  | 'semestre'
  | 'dias'
  | 'sinMovimientoMeses';

/** Todo se escribe como texto (o `null` en los selectores); `consultaDe` lo convierte para el servidor. */
export interface FiltrosDeReporte {
  articuloId: string | null;
  bodegaId: string | null;
  categoriaId: string | null;
  tipoDeInventario: string | null;
  corte: string;
  desde: string;
  hasta: string;
  anio: string;
  semestre: string | null;
  dias: string;
  sinMovimientoMeses: string;
}
