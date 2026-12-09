/** Un artículo de Inventarios, como lo necesita Ganadería para ligarlo a un producto sanitario. */
export interface ArticuloLigable {
  id: string;
  codigo: string;
  nombre: string;
}

/**
 * Lo que Ganadería lee de los artículos de Inventarios (módulo que puede estar apagado: la tabla existe y la
 * seguridad por empresa limita lo que se ve). Corre dentro de la unidad de trabajo de quien la usa.
 */
export interface ArticulosDeInventarios {
  /** @throws RecursoNoEncontrado si el artículo no existe o no es de la empresa. */
  exigir(articuloId: string): Promise<void>;
  listar(): Promise<ArticuloLigable[]>;
}
