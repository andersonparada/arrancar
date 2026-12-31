import { sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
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

  async marcadoDeAbonos(abonoIds: readonly string[]): Promise<ReadonlyMap<string, number>> {
    if (abonoIds.length === 0) return new Map();
    const lista = sql.join(
      abonoIds.map((id) => sql`${id}::uuid`),
      sql`, `,
    );
    const { rows } = await transaccionEnCurso().execute<{ abono_id: string; marcado: string }>(
      sql`select abono_id, marcado::text from cuentas_por_cobrar.marcas_de_abonos(array[${lista}])`,
    );
    return new Map(rows.map((fila) => [fila.abono_id, aCentavos(fila.marcado)]));
  }

  async marcadoDeLaVenta(ventaId: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ marcado: string }>(
      sql`select cuentas_por_cobrar.saldo_marcado_de_la_venta(${ventaId}::uuid)::text as marcado`,
    );
    return aCentavos(rows[0]!.marcado);
  }
}
