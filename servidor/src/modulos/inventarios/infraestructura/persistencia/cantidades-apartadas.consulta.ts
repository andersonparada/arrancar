import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CantidadApartada } from '../../dominio/apartado-por-perdida.js';
import { aDiezmilesimas } from '../../dominio/decimales.js';

/**
 * Con la función `inventarios.cantidades_apartadas`, que no depende del alcance de bodegas del usuario. Devuelve sin
 * montos ni nombres lo que aparta cada línea de las pérdidas de producción por aprobar.
 */
export async function cantidadesApartadas(articuloIds: readonly string[]): Promise<CantidadApartada[]> {
  if (articuloIds.length === 0) return [];
  const { rows } = await transaccionEnCurso().execute<Record<string, string | null>>(sql`
    select ajuste_id, bodega_id, articulo_id, lote_id, fecha::text as fecha, cantidad::text as cantidad
      from inventarios.cantidades_apartadas(${sql.param([...articuloIds])}::uuid[])`);
  return rows.map((fila) => ({
    ajusteId: fila.ajuste_id!,
    bodegaId: fila.bodega_id!,
    articuloId: fila.articulo_id!,
    loteId: fila.lote_id ?? null,
    fecha: fila.fecha!,
    cantidad: aDiezmilesimas(fila.cantidad!),
  }));
}
