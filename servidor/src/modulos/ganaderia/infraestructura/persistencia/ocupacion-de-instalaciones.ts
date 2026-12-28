import { sql, type SQL, type SQLWrapper } from 'drizzle-orm';
import { enSql } from '../../../core/base-datos/restricciones.js';
import { TIPOS_DE_ENTRADA } from '../../dominio/movimiento-de-lote.js';

/**
 * Las cabezas de los lotes abiertos de una instalación: el saldo de los que van por cabezas más los animales de los
 * que van por animal (un lote solo tiene una de las dos cosas).
 */
export function cabezasEnInstalacion(instalacionId: SQLWrapper): SQL<number> {
  const abiertos = sql`select l.id from ganaderia.lotes l where l.instalacion_id = ${instalacionId} and l.estado = 'abierto'`;
  return sql<number>`((
    select coalesce(sum(case when m.tipo in (${enSql(TIPOS_DE_ENTRADA)}) then m.cabezas else -m.cabezas end), 0)::int
    from ganaderia.movimientos_de_lote m where m.lote_id in (${abiertos}) and m.estado = 'vigente'
  ) + (
    select count(*)::int from ganaderia.animales_en_lotes p where p.lote_id in (${abiertos}) and p.hasta is null
  ))`;
}
