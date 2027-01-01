import { inArray, sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LiberacionesDeSaldo } from '../../aplicacion/puertos/puertos-de-devoluciones.js';
import { aplicacionesDeAbonos, aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { devoluciones, devolucionesDeSaldo } from './devoluciones.tablas.js';
import { diaDeGuatemala } from './saldos.sql.js';

/**
 * El día en que se quitó la última aplicación de esos orígenes. La trasladada a una factura no libera dinero, ni la
 * copia que se deshizo al anularla y devolvió su original, ni la copia vieja de algo que se volvió a trasladar
 * (VCJ-9).
 */
function quitadas(tabla: SQL, origen: 'cobro_id' | 'abono_id', ids: string[]): SQL {
  return sql`select ${sql.raw(diaDeGuatemala('a.actualizado_en'))} as dia from ${tabla} a
    where ${inArray(sql`a.${sql.identifier(origen)}`, ids)}
      and not a.vigente and not exists (select 1 from ${tabla} n where n.trasladada_de_id = a.id and n.vigente)
      and not exists (select 1 from ${tabla} o where o.id = a.trasladada_de_id and o.vigente)
      and not exists (select 1 from ${tabla} h where h.trasladada_de_id = a.trasladada_de_id and h.vigente)`;
}

/** La seguridad por empresa (RLS) limita las filas. */
export class LiberacionesDeSaldoDrizzle implements LiberacionesDeSaldo {
  async ultima(origenes: Parameters<LiberacionesDeSaldo['ultima']>[0]): Promise<string | null> {
    const cobroIds = origenes.flatMap(({ cobroId }) => (cobroId ? [cobroId] : []));
    const abonoIds = origenes.flatMap(({ abonoId }) => (abonoId ? [abonoId] : []));
    const anuladas = sql`select ${sql.raw(diaDeGuatemala('d.anulado_en'))} as dia
      from ${devolucionesDeSaldo} v join ${devoluciones} d on d.id = v.devolucion_id
      where d.estado = 'anulado' and (${inArray(sql`v.cobro_id`, cobroIds)} or ${inArray(sql`v.abono_id`, abonoIds)})`;
    const { rows } = await transaccionEnCurso().execute<{ dia: string | null }>(sql`
      select max(dia)::text as dia from (
        ${quitadas(sql`${aplicacionesDeCobros}`, 'cobro_id', cobroIds)}
        union all ${quitadas(sql`${aplicacionesDeAbonos}`, 'abono_id', abonoIds)}
        union all ${anuladas}) liberaciones`);
    return rows[0]?.dia ?? null;
  }
}
