import { sql } from 'drizzle-orm';
import { bd } from '../../core/base-datos/conexion.js';
import { ejecutorActual } from '../../core/compartido/infraestructura/ejecutor-actual.js';

/** Con algo sin terminar de certificar no se apaga Factura electrónica, Ventas ni el Libro de ventas (§3.4). */
export async function impedimentoDeSolicitudes(cuentaId: string): Promise<string | null> {
  const resultado = await ejecutorActual(bd).execute<{ total: number }>(
    sql`select facturacion_fel.empresas_con_solicitudes_sin_resolver(${cuentaId}::uuid) as total`,
  );
  const total = Number(resultado.rows[0]?.total ?? 0);
  if (total === 0) return null;
  const empresas = `${total} ${total === 1 ? 'empresa' : 'empresas'} de la cuenta`;
  return `hay facturas sin terminar de certificar en ${empresas}. Resuélvalas en Facturas por certificar.`;
}
