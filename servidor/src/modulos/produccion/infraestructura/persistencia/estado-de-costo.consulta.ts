import { sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { PeriodoDeReporte } from '../../aplicacion/puertos/consultas-de-reportes.js';
import type { DatosDelEstadoDeCosto } from '../../dominio/reportes/estado-de-costo.js';
import { filasDe, terminadosEn } from './reportes-de-lotes.consulta.js';

/** Lo que se hace aquí por lote: su inventario es el «en proceso» y el «terminado» del estado de costo. */
const POR_LOTE = sql`select articulo_id from produccion.recetas where se_hace = 'por_lote'`;

const delLote = ({ desde, hasta }: PeriodoDeReporte, columna: string) =>
  sql`${sql.raw(columna)} between ${desde}::date and ${hasta}::date`;

/** Lo que entró a los lotes del período. Lo que se hace aquí y usa otro lote no cuenta: ya está en su costo. */
const deLosLotes = (periodo: PeriodoDeReporte) => sql`select
    (select coalesce(sum(c.costo), 0) from produccion.consumos_de_orden c
       join produccion.ordenes o on o.id = c.orden_id
      where ${terminadosEn(periodo)} and c.articulo_id not in (${POR_LOTE}))::text as insumos,
    coalesce(sum(o.mano_de_obra), 0)::text as "manoDeObra",
    coalesce(sum(o.gastos_indirectos), 0)::text as indirectos,
    (select coalesce(sum(a.monto), 0) from produccion.actualizaciones_de_costo a
      where a.estado = 'vigente' and ${delLote(periodo, 'a.fecha')})::text as cambios,
    (select coalesce(sum(d.monto), 0) from produccion.diferencias_de_costo d
      where d.actualizacion_id is null)::text as pendiente
  from produccion.ordenes o where ${terminadosEn(periodo)}`;

const EN_PROCESO = sql`a.tipo_de_inventario = 'producto_en_proceso'`;
const TERMINADO = sql`a.tipo_de_inventario <> 'producto_en_proceso'`;

/** Los movimientos vigentes de lo que se hace por lote, de un grupo, con su documento (que lleva las bodegas). */
const movimientosDe = (grupo: SQL) => sql`inventarios.movimientos m
    join inventarios.documentos d on d.id = m.documento_id
    join inventarios.articulos a on a.id = m.articulo_id
   where m.vigente and m.articulo_id in (${POR_LOTE}) and ${grupo}`;

/** Saldo al empezar y al terminar, lo vendido (menos lo devuelto) y lo demás que salió del período. */
const inventarioDe = ({ desde, hasta }: PeriodoDeReporte, grupo: SQL) => sql`select
    coalesce(sum(m.costo_total) filter (where m.fecha < ${desde}::date), 0)::text as inicial,
    coalesce(sum(m.costo_total) filter (where m.fecha <= ${hasta}::date), 0)::text as final,
    coalesce(-sum(m.costo_total) filter (where m.fecha between ${desde}::date and ${hasta}::date
      and d.clase in ('salida_por_venta', 'devolucion_de_venta')), 0)::text as vendido,
    coalesce(-sum(m.costo_total) filter (where m.fecha between ${desde}::date and ${hasta}::date
      and m.tipo <> 'valor' and d.clase not in ('entrada_de_produccion', 'salida_a_produccion')), 0)::text as otras
  from ${movimientosDe(grupo)}`;

/** Las salidas de ingredientes de lo preparado y lo que de ellas volvió por una devolución. */
const alVender = (periodo: PeriodoDeReporte) => sql`
  select coalesce(-sum(x.costo_total), 0)::text as costo from (
    select s.costo_total, s.id from produccion.preparaciones p
      join inventarios.movimientos s on s.linea_de_origen_id = p.linea_de_venta_id and s.tipo = 'salida' and s.vigente
      join inventarios.documentos d on d.id = s.documento_id and d.estado = 'vigente'
     where p.vigente and ${delLote(periodo, 's.fecha')} and s.articulo_id not in (${POR_LOTE})
    union all
    select r.costo_total, r.id from inventarios.movimientos r
      join inventarios.documentos dr on dr.id = r.documento_id and dr.estado = 'vigente'
      join inventarios.movimientos s on s.id = r.movimiento_de_origen_id and s.tipo = 'salida' and s.vigente
      join produccion.preparaciones p on p.linea_de_venta_id = s.linea_de_origen_id and p.vigente
     where r.vigente and dr.clase = 'devolucion_de_venta' and ${delLote(periodo, 'r.fecha')}
       and r.articulo_id not in (${POR_LOTE})) x`;

type Cifras = Record<string, string>;

const centavos = (fila: Cifras, clave: string) => aCentavos(fila[clave]!);

const saldos = (fila: Cifras) => ({
  inicialCentavos: centavos(fila, 'inicial'),
  finalCentavos: centavos(fila, 'final'),
});

export async function estadoDeCosto(periodo: PeriodoDeReporte): Promise<Omit<DatosDelEstadoDeCosto, 'conVentas'>> {
  const una = async (consulta: SQL) => (await filasDe<Cifras>(consulta))[0]!;
  const lotes = await una(deLosLotes(periodo));
  const enProceso = await una(inventarioDe(periodo, EN_PROCESO));
  const terminado = await una(inventarioDe(periodo, TERMINADO));
  return {
    insumosCentavos: centavos(lotes, 'insumos'),
    manoDeObraCentavos: centavos(lotes, 'manoDeObra'),
    indirectosCentavos: centavos(lotes, 'indirectos'),
    cambiosDeCostoCentavos: centavos(lotes, 'cambios'),
    pendienteCentavos: centavos(lotes, 'pendiente'),
    enProceso: { ...saldos(enProceso), otrasSalidasCentavos: centavos(enProceso, 'otras') },
    terminado: { ...saldos(terminado), vendidoCentavos: centavos(terminado, 'vendido') },
    alVenderCentavos: centavos(await una(alVender(periodo)), 'costo'),
  };
}
