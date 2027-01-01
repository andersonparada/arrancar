import { sql } from 'drizzle-orm';
import { bd } from '../../core/base-datos/conexion.js';
import { ejecutorActual } from '../../core/compartido/infraestructura/ejecutor-actual.js';

async function contar(consulta: ReturnType<typeof sql>): Promise<number> {
  const { rows } = await ejecutorActual(bd).execute<{ abiertas: number }>(consulta);
  return Number(rows[0]?.abiertas ?? 0);
}

/** Con órdenes sin terminar no se apaga el módulo. Solo cuenta: no dice de qué empresa son. */
export async function impedimentoDeOrdenes(cuentaId: string): Promise<string | null> {
  const abiertas = await contar(sql`select compras.ordenes_abiertas_de_la_cuenta(${cuentaId}::uuid) as abiertas`);
  if (abiertas === 0) return null;
  return `Hay ${abiertas} orden(es) de compra sin terminar: ciérrelas o anúlelas primero.`;
}

/** Sin Inventarios no habría dónde recibir lo pedido para bodega. */
export async function impedimentoDeOrdenesParaBodega(cuentaId: string): Promise<string | null> {
  const abiertas = await contar(sql`select compras.ordenes_para_bodega_de_la_cuenta(${cuentaId}::uuid) as abiertas`);
  if (abiertas === 0) return null;
  return `Hay ${abiertas} orden(es) de compra para bodega sin terminar: ciérrelas o anúlelas primero.`;
}
