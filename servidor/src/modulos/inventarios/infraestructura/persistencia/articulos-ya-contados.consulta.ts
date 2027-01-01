import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConteoAnuladoConCantidades } from '../../../core/contratos/inventarios-correcciones.contratos.js';
import type { ConteosDeArticulos, PedidoDeConteos } from '../../aplicacion/puertos/conteos-de-articulos.js';
import { claveDelCandadoDeLaBodega } from './candado-de-la-bodega.js';

/**
 * Si el conteo `c` alcanza al artículo `a`: tiene su línea, o es de toda la bodega o de su categoría y el artículo está
 * en esa bodega (o es la del lote). Al abrir solo se copian existencias mayores que cero, así que las líneas no bastan.
 */
const alcanza = (articuloId: string, bodegaDelLote: string): SQL => sql`(
  exists (select 1 from inventarios.lineas_de_conteo l where l.conteo_id = c.id and l.articulo_id = ${articuloId})
  or (coalesce(c.categoria_id = (select a.categoria_id from inventarios.articulos a where a.id = ${articuloId}), true)
      and (c.bodega_id = ${bodegaDelLote} or exists (select 1 from inventarios.existencias e
        where e.bodega_id = c.bodega_id and e.articulo_id = ${articuloId} and e.cantidad <> 0))))`;

const posterior = ({ fechaDelLote, anotadoEn }: PedidoDeConteos): SQL => sql`(c.estado = 'en_curso'
  or (c.estado = 'cerrado' and (c.fecha >= ${fechaDelLote}::date or c.cerrado_en >= ${anotadoEn}::timestamptz)))`;

export class ArticulosYaContadosDrizzle implements ConteosDeArticulos {
  /** El candado compartido de todas las bodegas, ordenadas por id: abrir un conteo toma el de la suya en exclusivo. */
  async bloquearTodasLasBodegas(): Promise<void> {
    const transaccion = transaccionEnCurso();
    const { rows } = await transaccion.execute<{ id: string }>(sql`select id from inventarios.bodegas order by id`);
    for (const { id } of rows) {
      await transaccion.execute(sql`select pg_advisory_xact_lock_shared(${claveDelCandadoDeLaBodega(id)})`);
    }
  }

  async conteoQueImpide(pedido: PedidoDeConteos, articuloId: string) {
    const { rows } = await transaccionEnCurso().execute<{ numero: number; estado: string; articulo: string }>(sql`
      select c.numero, c.estado, (select nombre from inventarios.articulos where id = ${articuloId}) as articulo
        from inventarios.conteos c
       where ${posterior(pedido)} and ${alcanza(articuloId, pedido.bodegaDelLote)}
       order by (c.estado = 'en_curso') desc, c.numero limit 1`);
    return rows[0] ?? null;
  }

  async anuladosConCantidades(pedido: PedidoDeConteos, articuloId: string): Promise<ConteoAnuladoConCantidades[]> {
    const { rows } = await transaccionEnCurso().execute<Record<string, string> & { numero: number }>(sql`
      select c.numero, c.fecha::text as fecha, c.motivo_de_anulacion as motivo,
             sum(l.contado)::text as contado, sum(l.existencia_teorica)::text as esperado
        from inventarios.conteos c
        join inventarios.lineas_de_conteo l on l.conteo_id = c.id and l.articulo_id = ${articuloId}
       where c.estado = 'anulado' and c.anulado_en >= ${pedido.anotadoEn}::timestamptz and l.contado is not null
       group by c.id order by c.numero`);
    return rows.map((fila) => ({
      ...{ numero: fila.numero, fecha: fila.fecha!, motivo: fila.motivo!, articuloId },
      ...{ contado: fila.contado!, esperado: fila.esperado! },
    }));
  }

  /** Si desde el lote se anotó un faltante (se anotó de más) o un sobrante (de menos) del artículo, también sin aprobar. */
  async tieneAjustes(pedido: PedidoDeConteos, articuloId: string, sentido: 1 | -1): Promise<boolean> {
    const propios = sql.join(
      [...pedido.ajustesDelLote, '00000000-0000-0000-0000-000000000000'].map((id) => sql`${id}::uuid`),
      sql`, `,
    );
    const { rows } = await transaccionEnCurso().execute(sql`
      select 1 from inventarios.lineas_de_ajuste l join inventarios.ajustes a on a.id = l.ajuste_id
       where l.articulo_id = ${articuloId} and a.estado in ('por_aprobar', 'aprobado') and a.id not in (${propios})
         and a.creado_en >= ${pedido.anotadoEn}::timestamptz
         and l.cantidad * ${sentido}::int > 0
       limit 1`);
    return rows.length > 0;
  }

  async facturadosDespuesDe(entradaIds: readonly string[]): Promise<string[]> {
    const entradas = sql.join(
      entradaIds.map((id) => sql`${id}::uuid`),
      sql`, `,
    );
    const { rows } = await transaccionEnCurso().execute<{ articulo: string }>(sql`
      select distinct e.articulo_id as articulo from inventarios.movimientos e
        join inventarios.movimientos s on s.articulo_id = e.articulo_id and s.vigente and s.tipo = 'salida'
         and (s.fecha, s.secuencia) > (e.fecha, e.secuencia)
        join inventarios.documentos d on d.id = s.documento_id
       where e.id in (${entradas})
         and ((d.clase = 'salida_especial' and d.numero_fel is not null)
           or exists (select 1 from inventarios.lineas_de_ajuste l
                       where l.movimiento_id = s.id and l.factura_resolucion = 'facturado'))`);
    return rows.map((fila) => fila.articulo);
  }
}
