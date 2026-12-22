import { sql, type SQL } from 'drizzle-orm';

/** La unidad base de lo cosechado como principal en el ciclo (la del artículo): «qq», «cajas»… `ciclo` es el alias de la consulta. */
export const unidadDeCosechaDe = (ciclo: 'ci' | 'c'): SQL => sql`(select string_agg(distinct u.simbolo, ', ')
  from cultivos.renglones_de_cosecha r2 join cultivos.cosechas c2 on c2.id = r2.cosecha_id
  join inventarios.articulos a2 on a2.id = r2.articulo_id join inventarios.unidades u on u.id = a2.unidad_base_id
 where c2.ciclo_id = ${sql.raw(ciclo)}.id and c2.estado = 'vigente' and r2.papel = 'principal')`;
