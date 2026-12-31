import { sql } from 'drizzle-orm';
import { bd } from '../../core/base-datos/conexion.js';
import { ejecutorActual } from '../../core/compartido/infraestructura/ejecutor-actual.js';

/** Con órdenes sin terminar no se apaga el módulo. Solo cuenta: no dice de qué empresa son. */
export async function impedimentoDeOrdenes(cuentaId: string): Promise<string | null> {
  const { rows } = await ejecutorActual(bd).execute<{ abiertas: number }>(
    sql`select compras.ordenes_abiertas_de_la_cuenta(${cuentaId}::uuid) as abiertas`,
  );
  const abiertas = Number(rows[0]?.abiertas ?? 0);
  if (abiertas === 0) return null;
  return `Hay ${abiertas} orden(es) de compra sin terminar: ciérrelas o anúlelas primero.`;
}
