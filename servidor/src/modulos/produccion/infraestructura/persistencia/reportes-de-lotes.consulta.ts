import { sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PeriodoDeReporte } from '../../aplicacion/puertos/consultas-de-reportes.js';
import type { ProductoHecho } from '../../dominio/reportes/costo-y-margen.js';
import type { IngredienteGastado, LoteHecho } from '../../dominio/reportes/esperado-contra-real.js';

export async function filasDe<Fila>(consulta: SQL): Promise<Fila[]> {
  const { rows } = await transaccionEnCurso().execute(consulta);
  return rows as Fila[];
}

/** Los lotes `o` terminados en el período. */
export const terminadosEn = ({ desde, hasta }: PeriodoDeReporte) =>
  sql`o.estado = 'terminada' and o.fecha between ${desde}::date and ${hasta}::date`;

/** Cada artículo con receta una vez: manda la receta en uso. */
const RECETADOS = sql`select distinct on (r.articulo_id) r.articulo_id, r.se_hace, a.nombre, u.nombre as unidad
   from produccion.recetas r
   join inventarios.articulos a on a.id = r.articulo_id
   join inventarios.unidades u on u.id = a.unidad_base_id
  order by r.articulo_id, r.activa desc, r.creado_en desc`;

/**
 * Lo que cada lote metió a la bodega, ya en la unidad base: la entrada del kardex, repartida entre buenos y dañados. El
 * costo lleva lo que cambió después (`diferencias_de_costo`).
 */
const hechoPorArticulo = (periodo: PeriodoDeReporte) => sql`select r.articulo_id,
    sum(e.cantidad * o.cantidad_producida / (o.cantidad_producida + o.cantidad_danada)) as buenos,
    sum(e.cantidad * o.cantidad_danada / (o.cantidad_producida + o.cantidad_danada)) as danados,
    sum(o.costo_total + coalesce((select sum(d.monto) from produccion.diferencias_de_costo d where d.orden_id = o.id), 0)) as costo
  from produccion.ordenes o
  join produccion.versiones v on v.id = o.version_id
  join produccion.recetas r on r.id = v.receta_id
  left join lateral (select sum(m.cantidad) as cantidad from inventarios.movimientos m
     where m.documento_id = o.documento_de_entrada_id and m.tipo = 'entrada' and m.vigente) e on true
 where ${terminadosEn(periodo)} and o.cantidad_producida + o.cantidad_danada > 0
 group by r.articulo_id`;

export async function productosHechos(periodo: PeriodoDeReporte): Promise<ProductoHecho[]> {
  const filas = await filasDe<Record<string, string>>(sql`
    select p.articulo_id as "articuloId", p.nombre, p.unidad, p.se_hace as "seHace",
      coalesce(h.buenos, 0)::numeric(16,4)::text as buenos, coalesce(h.danados, 0)::numeric(16,4)::text as danados,
      coalesce(h.costo, 0)::text as costo
      from (${RECETADOS}) p left join (${hechoPorArticulo(periodo)}) h on h.articulo_id = p.articulo_id
     order by p.nombre`);
  return filas.map(({ costo, ...fila }) => ({
    ...(fila as unknown as Omit<ProductoHecho, 'costoCentavos'>),
    costoCentavos: aCentavos(costo!),
  }));
}

/** Lo que salió por el ajuste de lo perdido o dañado del lote `o`, a lo que costó. */
const PERDIDO = sql`coalesce((select -sum(m.costo_total) from produccion.perdidas_de_orden p
    join inventarios.documentos d on d.ajuste_id = p.ajuste_id and d.estado = 'vigente'
    join inventarios.movimientos m on m.documento_id = d.id and m.vigente
   where p.orden_id = o.id), 0)`;

export async function lotesHechos(periodo: PeriodoDeReporte): Promise<LoteHecho[]> {
  const filas = await filasDe<Record<string, unknown>>(sql`
    select o.numero, o.fecha::text as fecha, a.nombre as producto, u.nombre as unidad,
      o.cantidad_preparada::text as preparada, o.cantidad_producida::text as buenos, o.cantidad_danada::text as danados,
      coalesce(o.costo_esperado, 0)::text as esperado, o.costo_total::text as real, ${PERDIDO}::text as perdido
      from produccion.ordenes o
      join produccion.versiones v on v.id = o.version_id
      join produccion.recetas r on r.id = v.receta_id
      join inventarios.articulos a on a.id = r.articulo_id
      join inventarios.unidades u on u.id = v.unidad_id
     where ${terminadosEn(periodo)}
     order by o.fecha, o.anio, o.numero`);
  return filas.map(({ esperado, real, perdido, ...fila }) => ({
    ...(fila as unknown as LoteHecho),
    esperadoCentavos: aCentavos(esperado as string),
    realCentavos: aCentavos(real as string),
    perdidoCentavos: aCentavos(perdido as string),
  }));
}

export async function ingredientesGastados(periodo: PeriodoDeReporte): Promise<IngredienteGastado[]> {
  const filas = await filasDe<Record<string, string>>(sql`
    select a.nombre, u.nombre as unidad, sum(c.cantidad_esperada)::text as esperado,
      sum(c.cantidad_usada)::text as usado, sum(c.cantidad_perdida)::text as perdido, sum(c.costo)::text as costo
      from produccion.consumos_de_orden c
      join produccion.ordenes o on o.id = c.orden_id
      join inventarios.articulos a on a.id = c.articulo_id
      join inventarios.unidades u on u.id = c.unidad_id
     where ${terminadosEn(periodo)}
     group by a.id, a.nombre, u.nombre
     order by a.nombre`);
  return filas.map(({ costo, ...fila }) => ({
    ...(fila as unknown as Omit<IngredienteGastado, 'costoCentavos'>),
    costoCentavos: aCentavos(costo!),
  }));
}
