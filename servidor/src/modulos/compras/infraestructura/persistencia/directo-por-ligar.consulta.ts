import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RecibidoDirecto } from '../../aplicacion/puertos/facturas.js';

const arreglo = (ids: readonly string[]) => `{${ids.join(',')}}`;

/** La base mira todas las bodegas y entrega solo cantidades. */
export async function directoPorLigar(ordenId: string, lineaIds: readonly string[]): Promise<RecibidoDirecto[]> {
  if (lineaIds.length === 0) return [];
  const { rows } = await transaccionEnCurso().execute<
    Record<'linea_de_documento' | 'linea_de_orden', string> & {
      cantidad: string | null;
    }
  >(
    sql`select linea_de_documento, linea_de_orden, cantidad::text
      from compras.recibido_directo_por_ligar(${ordenId}, ${arreglo(lineaIds)}::uuid[])`,
  );
  return rows.map((f) => ({
    lineaDeDocumentoId: f.linea_de_documento,
    lineaDeOrdenId: f.linea_de_orden,
    cantidad: f.cantidad,
  }));
}
