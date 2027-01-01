import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  LoteCorregible,
  ProductoDelLoteCorregible,
} from '../../aplicacion/puertos/repositorio-de-correcciones.js';
import { CANTIDAD_BUENA_VIGENTE, PUESTO_AL_DIA, VALOR_DE_REPARTO_VIGENTE } from './costo-vigente.sql.js';
import { ordenes } from './ordenes.tablas.js';

type Cabecera = Omit<LoteCorregible, 'productos' | 'anotadoEn'> & { anotadoEn: Date | string };

/**
 * Las salidas y traslados vigentes de lo que dio, en cualquier bodega, desde que entró. Lo que entró con número de lote
 * propio solo se da por usado con lo que salió de ese número; sin número (promedio móvil) no se puede saber de cuál salió
 * y se toma como usado. Lo trasladado ya impide anular el lote, así que tiene que poder corregirse.
 */
const USOS = sql`from produccion.productos_de_orden u
    join inventarios.movimientos e on e.id = u.movimiento_id
    join inventarios.movimientos s on s.articulo_id = e.articulo_id and s.vigente
     and (e.lote_id is null or coalesce(s.lote_id, e.lote_id) = e.lote_id)
   where u.orden_id = o.id and s.tipo in ('salida', 'traslado') and (s.fecha, s.secuencia) > (e.fecha, e.secuencia)`;

const SIN_USAR = sql`not exists (select 1 ${USOS})`;

/** Se da por usado, pero ninguna de esas salidas es segura de este lote. */
const USADO_SIN_SABERLO = sql`exists (select 1 ${USOS}) and not exists (select 1 ${USOS} and e.lote_id is not null)`;

async function cabecera(ordenId: string, bloquear: boolean): Promise<Cabecera | null> {
  const transaccion = transaccionEnCurso();
  if (bloquear) {
    await transaccion.execute(sql`select 1 from ${ordenes} where id = ${ordenId} for no key update`);
  }
  const { rows } = await transaccion.execute<Cabecera>(sql`
    select o.id as "ordenId", o.numero, o.fecha::text, o.estado, o.bodega_de_producto_id as "bodegaDeProductoId",
           o.documento_de_entrada_id as "documentoDeEntradaId", o.creado_por as "anotadoPor",
           o.creado_en as "anotadoEn", ${SIN_USAR} as "sinUsar", ${USADO_SIN_SABERLO} as "usadoSinSaberlo",
           array(select pe.ajuste_id::text from produccion.perdidas_de_orden pe where pe.orden_id = o.id) as "ajusteIds"
      from produccion.ordenes o where o.id = ${ordenId}`);
  return rows[0] ?? null;
}

async function productosDe(ordenId: string): Promise<ProductoDelLoteCorregible[]> {
  const { rows } = await transaccionEnCurso().execute<ProductoDelLoteCorregible & Record<string, unknown>>(sql`
    select p.id as "productoDeOrdenId", p.articulo_id as "articuloId", a.nombre, p.unidad_id as "unidadId",
           un.nombre as "unidadNombre", p.clase, p.cantidad_buena::text as "buenaOriginal",
           ${CANTIDAD_BUENA_VIGENTE}::text as buena, p.cantidad_danada::text as danada,
           p.precio_usado::text as precio, ${VALOR_DE_REPARTO_VIGENTE}::text as valor,
           (p.costo + ${PUESTO_AL_DIA})::text as costo, p.movimiento_id as "movimientoId"
      from produccion.productos_de_orden p
      join inventarios.articulos a on a.id = p.articulo_id
      join inventarios.unidades un on un.id = p.unidad_id
     where p.orden_id = ${ordenId}
     order by p.orden`);
  return rows;
}

export async function loteCorregible(ordenId: string, bloquear: boolean): Promise<LoteCorregible | null> {
  const fila = await cabecera(ordenId, bloquear);
  if (!fila) return null;
  return { ...fila, anotadoEn: new Date(fila.anotadoEn).toISOString(), productos: await productosDe(ordenId) };
}
