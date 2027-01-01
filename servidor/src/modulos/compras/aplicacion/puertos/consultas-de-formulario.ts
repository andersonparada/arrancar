import type { ConceptoPedibleDto, NombradoDto, PedidoAnteriorDto, ProductoPedibleDto } from '../dto/formulario.dto.js';

export interface ConsultasDeFormulario {
  proveedoresActivos(): Promise<NombradoDto[]>;
  conceptosActivos(): Promise<ConceptoPedibleDto[]>;
  productosActivos(): Promise<ProductoPedibleDto[]>;
  localidadesVisibles(): Promise<NombradoDto[]>;
  departamentos(): Promise<NombradoDto[]>;
  combustiblesActivos(): Promise<NombradoDto[]>;
  /** Las líneas de las órdenes ya enviadas a ese proveedor, de la más nueva a la más vieja. */
  pedidosA(proveedorId: string): Promise<PedidoAnteriorDto[]>;
}
