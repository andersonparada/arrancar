/** Sumas sin redondear: la cantidad en la unidad base y el costo del kardex en quetzales. */
export interface SumaDePreparados {
  cantidad: string;
  costo: string;
}

export interface ConsultasDePreparados {
  /** La unidad base del producto de la receta; nulo si la receta no existe. */
  unidadDe(recetaId: string): Promise<string | null>;
  /** Lo vendido cuyos ingredientes ya salieron, desde esa fecha (`AAAA-MM-DD`) o desde siempre. */
  sumar(recetaId: string, desde: string | null): Promise<SumaDePreparados>;
}
