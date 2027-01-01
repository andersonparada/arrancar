import type { PagadoAlProveedorEnElMes } from '../../../../core/contratos/libro-de-compras.contratos.js';
import type { ComprasPagadasDelMes } from '../../puertos/puertos-de-pagos.js';

/** Lo pagado al proveedor en el mes con «Compras ya pagadas», para el límite de bancarización de todos los módulos. */
export class ResponderPagadoEnComprasPagadas {
  constructor(private readonly dependencias: { consulta: ComprasPagadasDelMes }) {}

  ejecutar({ proveedorId, mes }: { proveedorId: string; mes: string }): Promise<PagadoAlProveedorEnElMes> {
    return this.dependencias.consulta.delProveedor(proveedorId, mes);
  }
}
