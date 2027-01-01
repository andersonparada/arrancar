import { sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { AlcanceDelEstadoDeCosto, PeriodoDeReporte } from '../../aplicacion/puertos/consultas-de-reportes.js';
import type { DatosDelEstadoDeCosto } from '../../dominio/reportes/estado-de-costo.js';
import { ajustesAlVender, ajustesDeLoHecho, SE_VE_SU_ENTRADA } from './ajustes-de-lo-salido.consulta.js';
import { filasDe, terminadosEn } from './filas-de-reporte.js';

/** Lo que se hace aquí por lote: su inventario es el «en proceso» y el «terminado» del estado de costo. */
const POR_LOTE = sql`select articulo_id from produccion.recetas where se_hace = 'por_lote' and articulo_id is not null
  union select p.articulo_id from produccion.productos_de_version p
    join produccion.versiones v on v.id = p.version_id and v.estado = 'publicada'
    join produccion.recetas r on r.id = v.receta_id and r.se_hace = 'por_lote'
  union select articulo_id from produccion.productos_de_orden`;

const delLote = ({ desde, hasta }: PeriodoDeReporte, columna: string) =>
  sql`${sql.raw(columna)} between ${desde}::date and ${hasta}::date`;

/** Lo puesto al día, sin lo de consumos hechos por lote: ese cambio ya entró en el lote que los hizo. */
const cambiosPuestosAlDia = (periodo: PeriodoDeReporte) => sql`select coalesce(sum(x.monto), 0)
    from produccion.diferencias_de_costo x
    join produccion.actualizaciones_de_costo a on a.id = x.actualizacion_id and a.estado = 'vigente'
    join inventarios.movimientos m on m.id = x.movimiento_id
   where ${delLote(periodo, 'a.fecha')} and m.articulo_id not in (${POR_LOTE})`;

/** Lo que falta poner al día: solo de lotes que se ven (la orden lleva la bodega) y siguen terminados. */
const porPonerAlDia = sql`select coalesce(sum(x.monto), 0)
    from produccion.diferencias_de_costo x
    join produccion.ordenes o on o.id = x.orden_id and o.estado = 'terminada'
   where x.actualizacion_id is null`;

/** Lo que entró a los lotes del período. Lo que se hace aquí y usa otro lote no cuenta: ya está en su costo. */
const deLosLotes = (periodo: PeriodoDeReporte) => sql`select
    (select coalesce(sum(c.costo), 0) from produccion.consumos_de_orden c
       join produccion.ordenes o on o.id = c.orden_id
      where ${terminadosEn(periodo)} and c.articulo_id not in (${POR_LOTE}))::text as insumos,
    coalesce(sum(o.mano_de_obra), 0)::text as "manoDeObra",
    coalesce(sum(o.gastos_indirectos), 0)::text as indirectos,
    (${cambiosPuestosAlDia(periodo)})::text as cambios,
    (${porPonerAlDia})::text as pendiente
  from produccion.ordenes o where ${terminadosEn(periodo)}`;

const EN_PROCESO = sql`a.tipo_de_inventario = 'producto_en_proceso'`;
const TERMINADO = sql`a.tipo_de_inventario <> 'producto_en_proceso'`;

/** Los artículos `m.articulo_id` que se hacen por lote, de un grupo. */
const hechosDe = (grupo: SQL) => sql`m.articulo_id in (${POR_LOTE}) and ${grupo}`;

/**
 * El costo de las dos mitades de un traslado es informativo y no siempre se anula (cada una toma el unitario de su
 * momento, y en tránsito falta la entrada): viendo todas las bodegas no es inventario que entre ni salga. A quien ve solo
 * algunas sí le entra y le sale.
 */
const sinTraslados = ({ veTodasLasBodegas }: AlcanceDelEstadoDeCosto) =>
  veTodasLasBodegas ? sql`and m.tipo <> 'traslado'` : sql``;

/**
 * `movimientos` no lleva alcance por bodega, y el documento de la salida de un traslado también lo ve quien tiene el
 * destino: un movimiento solo cuenta si se ve SU bodega. Los de valor se miden por la entrada que corrigen.
 */
const SE_VE_EL_MOVIMIENTO = sql`case when m.tipo = 'valor' then ${SE_VE_SU_ENTRADA}
    else exists (select 1 from inventarios.bodegas b where b.id = m.bodega_id) end`;

/** Sus movimientos vigentes de las bodegas que se ven, con su documento. */
const movimientosDe = (grupo: SQL, alcance: AlcanceDelEstadoDeCosto) => sql`inventarios.movimientos m
    join inventarios.documentos d on d.id = m.documento_id
    join inventarios.articulos a on a.id = m.articulo_id
   where m.vigente and ${hechosDe(grupo)} and ${SE_VE_EL_MOVIMIENTO} ${sinTraslados(alcance)}`;

type ConsultaDelEstado = PeriodoDeReporte & AlcanceDelEstadoDeCosto;

/**
 * La entrada de un traslado guarda el costo del día en que entró, y un cambio de costo posterior solo corrige la salida:
 * vale lo que vale su salida (`movimiento_de_origen_id`), o lo recibido no cuadraría con lo enviado.
 */
const VALOR = sql`coalesce(
    (select -s.costo_total from inventarios.movimientos s where s.id = m.movimiento_de_origen_id
      and m.tipo = 'traslado' and s.tipo = 'traslado' and m.cantidad > 0), m.costo_total)`;

/** Saldo al empezar y al terminar, lo vendido (menos lo devuelto), lo trasladado y lo demás que salió del período. */
const inventarioDe = ({ desde, hasta, ...alcance }: ConsultaDelEstado, grupo: SQL) => {
  const enElPeriodo = sql`m.fecha between ${desde}::date and ${hasta}::date`;
  return sql`select
    coalesce(sum(${VALOR}) filter (where m.fecha < ${desde}::date), 0)::text as inicial,
    coalesce(sum(${VALOR}) filter (where m.fecha <= ${hasta}::date), 0)::text as final,
    coalesce(-sum(${VALOR}) filter (where ${enElPeriodo}
      and d.clase in ('salida_por_venta', 'devolucion_de_venta')), 0)::text as vendido,
    coalesce(-sum(${VALOR}) filter (where ${enElPeriodo} and m.tipo = 'traslado'), 0)::text as traslados,
    coalesce(-sum(${VALOR}) filter (where ${enElPeriodo}
      and m.tipo <> 'valor' and d.clase not in ('entrada_de_produccion', 'salida_a_produccion', 'correccion_de_produccion')), 0)::text as otras
  from ${movimientosDe(grupo, alcance)}`;
};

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

const una = async (consulta: SQL) => (await filasDe<Cifras>(consulta))[0]!;

/** El inventario de un grupo: lo vendido lleva sus cambios de costo y las otras salidas no incluyen las ventas. */
async function grupoDe(periodo: ConsultaDelEstado, grupo: SQL) {
  const fila = await una(inventarioDe(periodo, grupo));
  const ajustes = await una(ajustesDeLoHecho(periodo, hechosDe(grupo)));
  return {
    ...saldos(fila),
    vendidoCentavos: centavos(fila, 'vendido') + centavos(ajustes, 'vendido'),
    otrasSalidasCentavos: centavos(fila, 'otras') - centavos(fila, 'vendido'),
    trasladosCentavos: centavos(fila, 'traslados'),
    sinVenderCentavos: centavos(ajustes, 'sinVender'),
  };
}

/** Los dos grupos; lo trasladado se nombra en el terminado y, en proceso, va con las otras salidas. */
async function inventarios(consulta: ConsultaDelEstado) {
  const { sinVenderCentavos: deEnProceso, trasladosCentavos: _, ...enProceso } = await grupoDe(consulta, EN_PROCESO);
  const { sinVenderCentavos: deTerminado, otrasSalidasCentavos: __, ...terminado } = await grupoDe(consulta, TERMINADO);
  return { enProceso, terminado, sinVenderAlCostoCentavos: deEnProceso + deTerminado };
}

export async function estadoDeCosto(
  periodo: PeriodoDeReporte,
  alcance: AlcanceDelEstadoDeCosto,
): Promise<Omit<DatosDelEstadoDeCosto, 'conVentas'>> {
  const lotes = await una(deLosLotes(periodo));
  const deInventario = await inventarios({ ...periodo, ...alcance });
  const ingredientes = centavos(await una(alVender(periodo)), 'costo');
  return {
    insumosCentavos: centavos(lotes, 'insumos'),
    manoDeObraCentavos: centavos(lotes, 'manoDeObra'),
    indirectosCentavos: centavos(lotes, 'indirectos'),
    cambiosDeCostoCentavos: centavos(lotes, 'cambios'),
    pendienteCentavos: centavos(lotes, 'pendiente'),
    ...deInventario,
    alVenderCentavos: ingredientes + centavos(await una(ajustesAlVender(periodo, POR_LOTE)), 'costo'),
  };
}
