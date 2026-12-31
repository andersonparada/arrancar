import { and, eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { aDiezmilesimas } from '../../dominio/cantidades.js';
import { lineasDeRecepciones, recepciones } from './recepciones.tablas.js';

const anotado = (ordenIds: string[]) =>
  transaccionEnCurso()
    .select({
      lineaId: lineasDeRecepciones.lineaDeOrdenId,
      cantidad: sql<string>`sum(${lineasDeRecepciones.cantidad})`,
    })
    .from(lineasDeRecepciones)
    .innerJoin(recepciones, eq(recepciones.id, lineasDeRecepciones.recepcionId))
    .where(and(inArray(recepciones.ordenId, ordenIds), eq(recepciones.estado, 'vigente')))
    .groupBy(lineasDeRecepciones.lineaDeOrdenId);

/** Lo devuelto antes de la factura; lo cuenta la base, que ve todas las bodegas y solo entrega cantidades. */
async function devuelto(ordenIds: string[]) {
  const { rows } = await transaccionEnCurso().execute<{ linea_id: string; cantidad: string }>(
    sql`select linea_id, cantidad::text from compras.devuelto_de_las_ordenes(${`{${ordenIds.join(',')}}`}::uuid[])`,
  );
  return rows;
}

/** Lo recibido directo de la factura en «Por recibir», de las líneas ligadas a una sola cosa de una orden. */
async function directo(ordenIds: string[]) {
  const { rows } = await transaccionEnCurso().execute<{ linea_id: string; cantidad: string }>(
    sql`select linea_id, cantidad::text from compras.recibido_directo_de_las_ordenes(${`{${ordenIds.join(',')}}`}::uuid[])`,
  );
  return rows;
}

/** Lo que ha llegado de cada línea de las órdenes dadas, en diezmilésimas y en la unidad en que se pidió. */
export async function recibidoPorLinea(ordenIds: string[]): Promise<Map<string, bigint>> {
  const recibido = new Map<string, bigint>();
  if (ordenIds.length === 0) return recibido;
  for (const { lineaId, cantidad } of await anotado(ordenIds)) recibido.set(lineaId, aDiezmilesimas(cantidad));
  for (const { linea_id: id, cantidad } of await directo(ordenIds))
    recibido.set(id, (recibido.get(id) ?? 0n) + aDiezmilesimas(cantidad));
  for (const { linea_id: id, cantidad } of await devuelto(ordenIds))
    recibido.set(id, (recibido.get(id) ?? 0n) - aDiezmilesimas(cantidad));
  return recibido;
}
