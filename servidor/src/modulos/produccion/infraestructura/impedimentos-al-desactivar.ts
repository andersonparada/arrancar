import { sql } from 'drizzle-orm';
import { bd } from '../../core/base-datos/conexion.js';
import { ejecutorActual } from '../../core/compartido/infraestructura/ejecutor-actual.js';

/** Producción no se apaga con costos por poner al día: apagada, nadie podría dejar su variación en cero (§4). */
export async function impedimentoDeCostos(cuentaId: string): Promise<string | null> {
  const resultado = await ejecutorActual(bd).execute<{ total: number }>(
    sql`select produccion.empresas_con_costos_por_poner_al_dia(${cuentaId}::uuid) as total`,
  );
  const total = Number(resultado.rows[0]?.total ?? 0);
  if (total === 0) return null;
  return `hay costos por poner al día en ${total} ${total === 1 ? 'empresa' : 'empresas'} de la cuenta. Póngalos al día antes.`;
}
