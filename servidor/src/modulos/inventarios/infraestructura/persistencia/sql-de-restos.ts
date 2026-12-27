import { sql, type SQL } from 'drizzle-orm';
import { restosDescartados } from './restos.tablas.js';

/** Vigente hoy o, con corte, hecho hasta ese día y no devuelto todavía a esa fecha. */
const alCorte = (corte?: string) =>
  corte
    ? sql`${restosDescartados.fecha} <= ${corte}::date and (${restosDescartados.vigente} or ${restosDescartados.fechaDeDevolucion} > ${corte}::date)`
    : sql`${restosDescartados.vigente}`;

/** Lo descartado como resto de la línea: como línea de factura (o suelta) o como la nota que compensa. */
export const restoSql = (lineaId: SQL, corte?: string): SQL<string> =>
  sql<string>`(select coalesce(sum(${restosDescartados.monto}), 0) from ${restosDescartados}
  where (${restosDescartados.lineaDeDocumentoId} = ${lineaId} or ${restosDescartados.lineaDeNotaId} = ${lineaId})
    and ${alCorte(corte)})`;
