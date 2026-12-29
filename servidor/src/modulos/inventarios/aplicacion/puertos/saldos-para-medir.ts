/** El precio y la existencia de un artículo en toda la empresa; nunca la cantidad de una bodega. */
export interface SaldosParaMedir {
  de(articuloId: string): Promise<{ costoUnitario: string; hayExistencia: boolean }>;
}
