/** Lo que la orden cita y vive en otros módulos; solo se ve lo de la empresa del contexto. */
export interface CatalogoDeCompras {
  proveedor(id: string): Promise<{ activo: boolean } | null>;
  /** De los pedidos, los conceptos de gasto que existen y están activos. */
  conceptosActivos(ids: readonly string[]): Promise<Set<string>>;
  articulosActivos(ids: readonly string[]): Promise<Set<string>>;
  unidadesActivas(ids: readonly string[]): Promise<Set<string>>;
  localidadExiste(id: string): Promise<boolean>;
  departamentoExiste(id: string): Promise<boolean>;
  /** Si la empresa tiene localidades activas, las vea o no el usuario. */
  empresaUsaLocalidades(): Promise<boolean>;
}
