import { sql, type SQL } from 'drizzle-orm';
import type { RenglonDeRevisionDeSaldos } from '../../aplicacion/puertos/carga-inicial.js';

export type FilaDeRevision = {
  hallazgo: RenglonDeRevisionDeSaldos['hallazgo'];
  registro_id: string;
  nombre: string | null;
  cantidad: number | null;
  corte: string | null;
  total: number;
};

/**
 * La revisión de los saldos iniciales de toda la empresa (función `security definer`), nombrada con la RLS de quien
 * revisa y con el total de cada clase en la misma pasada. Los que no ve quedan sin nombre.
 */
export const revisionDeSaldosSql = (fechaDeInicio: string, limite: number): SQL => sql`
  with nombrados as (
    select r.*, coalesce(c.codigo || ' (' || c.nombre || ')', l.nombre) as nombre
      from cultivos.revision_de_saldos_iniciales(${fechaDeInicio}::date) r
      left join cultivos.ciclos c on c.id = r.registro_id and r.hallazgo <> 'compras_en_bolsa'
      left join empresas.localidades l on l.id = r.registro_id and r.hallazgo = 'compras_en_bolsa'),
  numerados as (
    select n.*, count(*) over (partition by n.hallazgo)::int as total,
           row_number() over (partition by n.hallazgo order by n.nombre nulls last, n.registro_id) as orden
      from nombrados n)
  select hallazgo, registro_id, nombre, cantidad, corte::text as corte, total
    from numerados where orden <= ${limite} order by hallazgo, orden`;
