import { sql } from 'drizzle-orm';
import { bd } from '../../core/base-datos/conexion.js';
import { ejecutorActual } from '../../core/compartido/infraestructura/ejecutor-actual.js';

/** Con algo sin terminar de certificar, o rechazado por la SAT sin sustituta, no se apaga Factura electrónica, Ventas ni el Libro de ventas (§3.4). */
export async function impedimentoDeSolicitudes(cuentaId: string): Promise<string | null> {
  const resultado = await ejecutorActual(bd).execute<{ total: number }>(
    sql`select facturacion_fel.empresas_con_solicitudes_sin_resolver(${cuentaId}::uuid) as total`,
  );
  const total = Number(resultado.rows[0]?.total ?? 0);
  if (total === 0) return null;
  const empresas = `${total} ${total === 1 ? 'empresa' : 'empresas'} de la cuenta`;
  return `hay facturas sin terminar de certificar o rechazadas por la SAT sin sustituir en ${empresas}. Resuélvalas en Facturas por certificar o en la ficha de la venta.`;
}
