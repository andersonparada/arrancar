import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LecturaDeRamas, NodoDeRamaDeParcelas } from '../../aplicacion/puertos/ramas-de-parcelas.js';

type FilaDeRama = {
  id: string;
  madre_id: string | null;
  codigo: string;
  nombre: string;
  activo: boolean;
  util: string | null;
};

/** Los árboles de las parcelas pedidas con la útil de la medición que regía en la fecha. */
function consultaDeRamas(parcelaIds: readonly string[], fecha: string): SQL {
  const pedidas = sql.join(
    parcelaIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  return sql`
      with recursive arriba as (
        select id, parcela_madre_id from parcelas.parcelas where id in (${pedidas})
        union
        select p.id, p.parcela_madre_id from parcelas.parcelas p join arriba a on p.id = a.parcela_madre_id
      ), arbol as (
        select id from arriba where parcela_madre_id is null
        union
        select p.id from parcelas.parcelas p join arbol a on p.parcela_madre_id = a.id
      )
      select p.id, p.parcela_madre_id as madre_id, p.codigo, p.nombre, p.activo, m.superficie_util_m2::text as util
        from arbol
        join parcelas.parcelas p on p.id = arbol.id
        left join lateral (
          select superficie_util_m2 from parcelas.mediciones
           where parcela_id = p.id and estado = 'vigente' and vigente_desde <= ${fecha}::date
           order by vigente_desde desc limit 1) m on true
       order by p.codigo`;
}

/** Sube de las parcelas pedidas a su terreno y baja por todas sus divisiones, en una sola consulta. */
export class RamasDeParcelasDrizzle implements LecturaDeRamas {
  async de(parcelaIds: readonly string[], fecha: string): Promise<NodoDeRamaDeParcelas[]> {
    if (parcelaIds.length === 0) return [];
    const { rows } = await transaccionEnCurso().execute<FilaDeRama>(consultaDeRamas(parcelaIds, fecha));
    return rows.map((fila) => ({
      parcelaId: fila.id,
      madreId: fila.madre_id,
      codigo: fila.codigo,
      nombre: fila.nombre,
      activa: fila.activo,
      superficieUtilM2: fila.util,
    }));
  }
}
