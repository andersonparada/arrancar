/** Lo que se preparó y vendió; los costos solo con `produccion.costos.ver`. */
export interface CifrasDePreparados {
  cantidad: string;
  costo?: string;
  costoPorUnidad?: string;
}

export interface PreparadosDto {
  /** La unidad en que se cuenta el producto. */
  unidad: string;
  esteMes: CifrasDePreparados;
  total: CifrasDePreparados;
}
