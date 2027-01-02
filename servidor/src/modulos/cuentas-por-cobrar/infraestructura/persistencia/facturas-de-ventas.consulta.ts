import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FacturaDeUnaVentaLigable } from '../../../core/contratos/documentos-para-ligar.contratos.js';

const arreglo = (ids: readonly string[]): SQL => sql`${sql.param([...ids])}::uuid[]`;

/** Las facturas vigentes pedidas y las de las ventas pedidas, de cualquier caja, con las ventas que cubren. */
export async function facturasDeVentas(pedido: {
  ventaIds: readonly string[];
  facturaIds: readonly string[];
}): Promise<FacturaDeUnaVentaLigable[]> {
  if (pedido.ventaIds.length === 0 && pedido.facturaIds.length === 0) return [];
  const { rows } = await transaccionEnCurso().execute<{ venta_id: string; factura_id: string; numero: string }>(
    sql`select venta_id, factura_id, numero
        from cuentas_por_cobrar.facturas_de_ventas(${arreglo(pedido.ventaIds)}, ${arreglo(pedido.facturaIds)})`,
  );
  return rows.map(({ venta_id, factura_id, numero }) => ({ ventaId: venta_id, facturaId: factura_id, numero }));
}
