import type { RepositorioDeVentas } from '../../puertos/puertos-de-ventas.js';

/** Si la venta está regularizada, con la factura que la cubre para poder nombrarla. */
export async function regularizacionDe(
  ventas: Pick<RepositorioDeVentas, 'estaRegularizada' | 'facturaQueLaCubre'>,
  ventaId: string,
): Promise<{ factura: string | null } | null> {
  if (!(await ventas.estaRegularizada(ventaId))) return null;
  return { factura: await ventas.facturaQueLaCubre(ventaId) };
}
