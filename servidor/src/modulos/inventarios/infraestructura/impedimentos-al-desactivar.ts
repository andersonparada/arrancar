import { sql } from 'drizzle-orm';
import { bd } from '../../core/base-datos/conexion.js';
import { ejecutorActual } from '../../core/compartido/infraestructura/ejecutor-actual.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';

/**
 * Con mercadería recibida sin factura pendiente no se apaga el módulo que la puede resolver. Solo pesa en la cuenta que
 * tiene Inventarios, y solo cuenta: no dice de qué empresa es.
 */
export async function impedimentoPorFacturar(cuentaId: string): Promise<string | null> {
  if (!(await new ModulosActivosDeLaCuentaEnRegistro().activosPara(cuentaId)).has('inventarios')) return null;
  const { rows } = await ejecutorActual(bd).execute<{ pendientes: number }>(
    sql`select inventarios.entradas_por_facturar_pendientes(${cuentaId}::uuid) as pendientes`,
  );
  const pendientes = Number(rows[0]?.pendientes ?? 0);
  if (pendientes === 0) return null;
  return `Hay ${pendientes} entrada(s) de mercadería esperando su factura en Inventarios: devuélvalas o anúlelas primero.`;
}
