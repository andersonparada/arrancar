import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';

/** El tercero de la última retención aprobada del descuento (`planilla.beneficiario_acreditado_de`), sin limitar por alcance. */
export async function beneficiarioAcreditadoDe(descuentoId: string): Promise<string | null> {
  const { rows } = await transaccionEnCurso().execute<{ tercero: string | null }>(
    sql`select planilla.beneficiario_acreditado_de(${descuentoId}::uuid) as tercero`,
  );
  return rows[0]?.tercero ?? null;
}
