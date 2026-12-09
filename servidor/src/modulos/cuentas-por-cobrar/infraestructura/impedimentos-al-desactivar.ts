import { sql } from 'drizzle-orm';
import { bd } from '../../core/base-datos/conexion.js';
import { ejecutorActual } from '../../core/compartido/infraestructura/ejecutor-actual.js';

/**
 * Bancos no se desactiva mientras alguna empresa de la cuenta tenga la caja encendida (decisión del 2026-12-02). Lo
 * cuenta `cuentas_por_cobrar.empresas_con_caja_encendida`, una función `security definer` que devuelve solo un número y
 * solo responde por la cuenta de la transacción en curso. Consulta con esa misma transacción, no con otra conexión.
 */
export async function impedimentoDeBancos(cuentaId: string): Promise<string | null> {
  const resultado = await ejecutorActual(bd).execute<{ total: number }>(
    sql`select cuentas_por_cobrar.empresas_con_caja_encendida(${cuentaId}::uuid) as total`,
  );
  const total = Number(resultado.rows[0]?.total ?? 0);
  if (total === 0) return null;
  return `la caja de Ventas y cobros se usa en ${total} empresa(s) de la cuenta. Apáguela primero en Funciones.`;
}
