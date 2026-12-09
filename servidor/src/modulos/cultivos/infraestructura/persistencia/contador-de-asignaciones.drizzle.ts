import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ContadorDeAsignaciones } from '../../aplicacion/puertos/asignaciones.js';

/**
 * Cuenta las asignaciones vigentes con funciones `security definer` acotadas a la empresa (migración 0011): quien anula
 * una factura o cambia un movimiento puede no ver la localidad del ciclo, y la RLS le ocultaría la asignación.
 */
export class ContadorDeAsignacionesDrizzle implements ContadorDeAsignaciones {
  async deLinea(lineaId: string): Promise<number> {
    await this.esperarAsignacionesEnCurso('linea_de_compra', lineaId);
    return this.contar(sql`select cultivos.asignaciones_vigentes_de_linea(${lineaId}::uuid) as total`);
  }

  deDocumento(documentoId: string): Promise<number> {
    return this.contar(sql`select cultivos.asignaciones_vigentes_de_documento(${documentoId}::uuid) as total`);
  }

  async deMovimiento(movimientoId: string): Promise<number> {
    await this.esperarAsignacionesEnCurso('movimiento_bancario', movimientoId);
    return this.contar(sql`select cultivos.asignaciones_vigentes_de_movimiento(${movimientoId}::uuid) as total`);
  }

  /**
   * Toma el mismo candado consultivo que `AsignarCosto` (`OrigenesDeCostoDrizzle.bloquear`): si alguien está asignando esa
   * línea o movimiento, espera a que confirme y el conteo ya lo ve (el `for share` del documento no basta: no se excluyen).
   */
  private async esperarAsignacionesEnCurso(origen: string, id: string): Promise<void> {
    await transaccionEnCurso().execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${`cultivos.asignaciones:${origen}:${id}`}, 0))`,
    );
  }

  private async contar(consulta: ReturnType<typeof sql>): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ total: number }>(consulta);
    return Number(rows[0]?.total ?? 0);
  }
}
