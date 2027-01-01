/** Una unidad en que se puede pedir un producto. */
export interface UnidadPedibleDto {
  id: string;
  nombre: string;
}

export interface ProductoPedibleDto {
  id: string;
  nombre: string;
  unidadBaseId: string;
  /** La base primero; luego los empaques del producto y las de su misma magnitud. */
  unidades: UnidadPedibleDto[];
}

export interface ConceptoPedibleDto {
  id: string;
  nombre: string;
  tipoPorOmision: 'bien' | 'servicio';
  esInventario: boolean;
  esActivoFijo: boolean;
}

export interface NombradoDto {
  id: string;
  nombre: string;
}

/** Todo lo que la pantalla de una orden necesita elegir, en una sola petición y ordenado por nombre. */
export interface OpcionesDeOrdenDto {
  proveedores: NombradoDto[];
  conceptos: ConceptoPedibleDto[];
  /** Vacío si la empresa no lleva bodega. */
  productos: ProductoPedibleDto[];
  conBodega: boolean;
  localidades: NombradoDto[];
  departamentos: NombradoDto[];
  /** Quien no alcanza todas las localidades tiene que decir de cuál es la orden. */
  localidadObligatoria: boolean;
  /** Monedas extranjeras; el quetzal siempre está. */
  monedas: string[];
  combustibles: NombradoDto[];
}

/** Algo que ya se le pidió a este proveedor, para repetirlo de un toque. */
export interface PedidoAnteriorDto {
  descripcion: string;
  conceptoId: string;
  tipo: 'bien' | 'servicio';
  destinoDelCosto: 'gasto' | 'inventario' | 'activo_fijo';
  articuloId: string | null;
  unidadId: string | null;
  unidadNombre: string | null;
  cantidad: string;
  /** Nulo si no se pactó o si quien pregunta no ve precios. */
  precioUnitario: string | null;
  precioConIva: boolean;
  moneda: string;
  fecha: string;
}
