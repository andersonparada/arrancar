import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ContadorDeAsignaciones } from '../../aplicacion/puertos/asignaciones.js';

/**
 * Cuenta las asignaciones vigentes con funciones `security definer` acotadas a la empresa (migración 0011): quien anula
 * una factura o cambia un movimiento puede no ver la localidad del ciclo, y la RLS le ocultaría la asignación.
 */
export class ContadorDeAsignacionesDrizzle implements ContadorDeAsignaciones {
  deLinea(lineaId: string): Promise<number> {
    return this.contar(sql`select cultivos.asignaciones_vigentes_de_linea(${lineaId}::uuid) as total`);
  }

  deDocumento(documentoId: string): Promise<number> {
    return this.contar(sql`select cultivos.asignaciones_vigentes_de_documento(${documentoId}::uuid) as total`);
  }

  deMovimiento(movimientoId: string): Promise<number> {
    return this.contar(sql`select cultivos.asignaciones_vigentes_de_movimiento(${movimientoId}::uuid) as total`);
  }

  private async contar(consulta: ReturnType<typeof sql>): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ total: number }>(consulta);
    return Number(rows[0]?.total ?? 0);
  }
}
