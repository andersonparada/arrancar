export interface ConceptoDeGastoOfrecido {
  id: string;
  nombre: string;
}

/** Los conceptos de gasto de la empresa activa, del Libro de compras, y cuál proponer según lo ya clasificado. */
export interface ConceptosDeGasto {
  /** Activos y sin marca de activo fijo ni de inventario, por nombre. */
  ofrecidos(): Promise<ConceptoDeGastoOfrecido[]>;
  nombre(conceptoId: string): Promise<string | null>;
  /** El del último descarte o bien de control de una línea con este concepto de compra, si aún se ofrece. */
  propuestoParaCompra(conceptoDeCompraId: string): Promise<string | null>;
  /** El del último costo manual de un bien de control con esta clase de costo, si aún se ofrece. */
  propuestoParaClase(claseDeCosto: string): Promise<string | null>;
}
