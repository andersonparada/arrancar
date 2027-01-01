import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { PeriodoDeReporte } from '../../aplicacion/puertos/consultas-de-reportes.js';
import type { ProductoHecho } from '../../dominio/reportes/costo-y-margen.js';
import type { IngredienteGastado, LoteHecho } from '../../dominio/reportes/esperado-contra-real.js';
import { CAMBIO_EN_BASE, CANTIDAD_BUENA_VIGENTE } from './costo-vigente.sql.js';
import { COSTO_DE_PRODUCTO, pendienteDeLosDeVarios } from './costo-de-lo-hecho.consulta.js';
import { filasDe, terminadosEn } from './filas-de-reporte.js';

/**
 * Lo que se hace aquí, cada artículo una vez: el de una receta, o uno que sale de una de varios productos (publicada; un
 * borrador no cambia los reportes) o de un lote. Manda la receta en uso.
 */
const RECETADOS = sql`select distinct on (x.articulo_id) x.articulo_id, x.se_hace, a.nombre, u.nombre as unidad
   from (
     select r.articulo_id, r.se_hace, r.activa, r.creado_en, false as de_un_lote
       from produccion.recetas r where r.articulo_id is not null
     union all
     select p.articulo_id, r.se_hace, r.activa, r.creado_en, false
       from produccion.productos_de_version p
       join produccion.versiones v on v.id = p.version_id and v.estado = 'publicada'
       join produccion.recetas r on r.id = v.receta_id
     union all
     select p.articulo_id, 'por_lote', false, p.creado_en, true from produccion.productos_de_orden p
   ) x
   join inventarios.articulos a on a.id = x.articulo_id
   join inventarios.unidades u on u.id = a.unidad_base_id
  order by x.articulo_id, x.de_un_lote, x.activa desc, x.creado_en desc`;

/**
 * Lo que cada lote metió a la bodega, ya en la unidad base: la entrada del kardex, repartida entre buenos y dañados. El
 * costo lleva lo que cambió después.
 */
const hechoPorArticulo = (periodo: PeriodoDeReporte) => sql`select p.articulo_id,
    sum(e.cantidad * p.cantidad_buena / (p.cantidad_buena + p.cantidad_danada) + ${CAMBIO_EN_BASE}) as buenos,
    sum(e.cantidad * p.cantidad_danada / (p.cantidad_buena + p.cantidad_danada)) as danados,
    sum(${COSTO_DE_PRODUCTO}) as costo
  from produccion.ordenes o
  join produccion.productos_de_orden p on p.orden_id = o.id
  left join lateral (select sum(m.cantidad) as cantidad from inventarios.movimientos m
     where m.documento_id = o.documento_de_entrada_id and m.articulo_id = p.articulo_id
       and m.tipo = 'entrada' and m.vigente) e on true
 where ${terminadosEn(periodo)}
 group by p.articulo_id`;

export async function productosHechos(periodo: PeriodoDeReporte): Promise<ProductoHecho[]> {
  const filas = await filasDe<Record<string, string>>(sql`
    select p.articulo_id as "articuloId", p.nombre, p.unidad, p.se_hace as "seHace",
      coalesce(h.buenos, 0)::numeric(16,4)::text as buenos, coalesce(h.danados, 0)::numeric(16,4)::text as danados,
      coalesce(h.costo, 0)::text as costo
      from (${RECETADOS}) p left join (${hechoPorArticulo(periodo)}) h on h.articulo_id = p.articulo_id
     order by p.nombre`);
  const pendientes = await pendienteDeLosDeVarios(periodo);
  return filas.map(({ costo, ...fila }) => ({
    ...(fila as unknown as Omit<ProductoHecho, 'costoCentavos'>),
    costoCentavos: aCentavos(costo!) + (pendientes.get(fila.articuloId!) ?? 0),
  }));
}

/** Lo que salió por el ajuste de lo perdido o dañado del lote `o`, a lo que costó. */
const PERDIDO = sql`coalesce((select -sum(m.costo_total) from produccion.perdidas_de_orden p
    join inventarios.documentos d on d.ajuste_id = p.ajuste_id and d.estado = 'vigente'
    join inventarios.movimientos m on m.documento_id = d.id and m.vigente
   where p.orden_id = o.id), 0)`;

/** Con varios productos no se prorratea; si no salió nada (se perdió todo), nada debió costar. */
const ESPERADO = sql`case when o.rinde = 'varios'
    and not exists (select 1 from produccion.productos_de_orden q where q.orden_id = o.id)
    then 0 else coalesce(o.costo_esperado, 0) end`;

export async function lotesHechos(periodo: PeriodoDeReporte): Promise<LoteHecho[]> {
  const filas = await filasDe<Record<string, unknown>>(sql`
    select o.numero, o.fecha::text as fecha, coalesce(a.nombre, r.nombre) as producto, u.nombre as unidad,
      o.rinde, o.cantidad_preparada::text as preparada, coalesce((select ${CANTIDAD_BUENA_VIGENTE} from produccion.productos_de_orden p
         where p.orden_id = o.id and o.rinde <> 'varios'), o.cantidad_producida)::text as buenos,
      o.cantidad_danada::text as danados, o.costo_total::text as real, ${PERDIDO}::text as perdido,
      ${ESPERADO}::text as esperado
      from produccion.ordenes o
      join produccion.versiones v on v.id = o.version_id
      join produccion.recetas r on r.id = v.receta_id
      left join inventarios.articulos a on a.id = r.articulo_id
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
