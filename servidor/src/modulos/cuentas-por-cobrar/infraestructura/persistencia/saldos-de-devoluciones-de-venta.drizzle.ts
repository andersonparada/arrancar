import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { SaldosDeDevolucionesDeVenta } from '../../aplicacion/puertos/puertos-de-devoluciones.js';

async function siONo(consulta: SQL): Promise<boolean> {
  const { rows } = await transaccionEnCurso().execute<{ si: boolean }>(sql`select ${consulta} as si`);
  return rows[0]!.si;
}

export class SaldosDeDevolucionesDeVentaDrizzle implements SaldosDeDevolucionesDeVenta {
  deNotaPorCompletar(abonoId: string): Promise<boolean> {
    return siONo(sql`cuentas_por_cobrar.abono_de_nota_por_completar(${abonoId}::uuid)`);
  }

  porRegularizar(abonoIds: readonly string[]): Promise<boolean> {
    if (abonoIds.length === 0) return Promise.resolve(false);
    const lista = sql.join(
      abonoIds.map((id) => sql`${id}::uuid`),
      sql`, `,
    );
    return siONo(sql`cuentas_por_cobrar.abonos_por_regularizar(array[${lista}])`);
  }
}
