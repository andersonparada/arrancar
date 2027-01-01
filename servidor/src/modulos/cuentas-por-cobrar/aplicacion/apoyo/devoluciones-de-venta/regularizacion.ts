import type { RepositorioDeVentas } from '../../puertos/puertos-de-ventas.js';

/**
 * La liga que impide devolver, con la factura para nombrarla. La de la factura del día no lo impide: el cajero ya
 * devolvió el dinero; se mueven caja, existencia y ventas, y el Libro no cambia (D1-i).
 */
export async function regularizacionDe(
  ventas: Pick<RepositorioDeVentas, 'estaRegularizada' | 'montoEnFacturaDelDia' | 'facturaQueLaCubre'>,
  ventaId: string,
): Promise<{ factura: string | null } | null> {
  if (!(await ventas.estaRegularizada(ventaId)) || (await ventas.montoEnFacturaDelDia(ventaId)) !== null) return null;
  return { factura: await ventas.facturaQueLaCubre(ventaId) };
}
