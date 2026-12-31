import { and, eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { aDiezmilesimas } from '../../dominio/cantidades.js';
import { SIN_FACTURAR, type Facturado } from '../../dominio/cotejo.js';
import { facturasDeOrdenes } from './facturas.tablas.js';

const suma = (filtro: string) =>
  sql<string>`coalesce(sum(${facturasDeOrdenes.cantidad}) filter (where ${sql.raw(filtro)}), 0)`;

const filasDe = (ordenIds: string[]) =>
  transaccionEnCurso()
    .select({
      lineaId: facturasDeOrdenes.lineaDeOrdenId,
      cantidad: suma('signo = 1'),
      con: suma('signo = -1 and repone'),
      sin: suma('signo = -1 and not repone'),
    })
    .from(facturasDeOrdenes)
    .innerJoin(documentos, eq(documentos.id, facturasDeOrdenes.documentoDeCompraId))
    .where(
      and(
        inArray(facturasDeOrdenes.ordenId, ordenIds),
        eq(facturasDeOrdenes.vigente, true),
        eq(documentos.estado, 'vigente'),
      ),
    )
    .groupBy(facturasDeOrdenes.lineaDeOrdenId);

/** Las cantidades facturadas y devueltas de cada línea de las órdenes, en diezmilésimas. */
export async function facturadoPorLinea(ordenIds: string[]): Promise<Map<string, Facturado>> {
  if (ordenIds.length === 0) return new Map();
  const filas = await filasDe(ordenIds);
  return new Map(
    filas.map(({ lineaId, cantidad, con, sin }) => [
      lineaId,
      {
        ...SIN_FACTURAR,
        cantidad: aDiezmilesimas(cantidad),
        devueltaConReposicion: aDiezmilesimas(con),
        devueltaSinReposicion: aDiezmilesimas(sin),
      },
    ]),
  );
}
