import { and, eq, sql, type SQL } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  CalculoDeMerma,
  LecturaDeMerma,
  RepositorioDeCalculosDeMerma,
} from '../../aplicacion/puertos/calculos-de-merma.js';
import { aDiezmilesimas, deDiezmilesimas } from '../../dominio/decimales.js';
import type { RespaldoDeMargen } from '../../dominio/margen-de-merma.js';
import { calculosDeMerma } from './calculos-de-merma.tablas.js';
import { consultaEntreConteos } from './entre-conteos.sql.js';

type Fila = {
  articulo_id: string;
  falto: string;
  vendido: string;
  hasta: string;
  desde: string | null;
  anterior_id: string | null;
  articulo_del_margen_id: string | null;
  porcentaje: string | null;
  respaldo: RespaldoDeMargen | null;
  margen_perdido: 'vencido' | 'anulado' | null;
  ajuste_pendiente: boolean;
};

/**
 * El renglón de margen del artículo para la fecha del conteo: el vigente (dos no se traslapan) o, si ya no hay, el último
 * que venció o se anuló, para poder decir por qué no hubo merma.
 */
const margenDelArticulo = (cual: SQL) => sql`left join lateral (
  select am.id as articulo_del_margen_id, am.porcentaje, mm.respaldo, mm.vale_desde, mm.vale_hasta,
         case when mm.anulado_en is not null then 'anulado' when x.fecha > mm.vale_hasta then 'vencido' end as margen_perdido
    from inventarios.articulos_del_margen am
    join inventarios.margenes_de_merma mm on mm.id = am.margen_id and mm.empresa_id = am.empresa_id
   where am.articulo_id = x.articulo_id and (am.bodega_id is null or am.bodega_id = x.bodega_id)
     and x.fecha >= mm.vale_desde ${cual}
   order by (mm.anulado_en is null and x.fecha <= mm.vale_hasta) desc, (x.fecha <= mm.vale_hasta) desc,
            mm.vale_hasta desc, mm.creado_en desc
   limit 1) mg on true`;

const columnasDelMargen = sql`, mg.articulo_del_margen_id, mg.porcentaje, mg.respaldo, mg.margen_perdido`;

/** Hay otro ajuste por aprobar con faltante de ese artículo en esa bodega: la diferencia podría contarse dos veces. */
const AJUSTE_PENDIENTE = sql`exists (select 1 from inventarios.lineas_de_ajuste l
  join inventarios.ajustes a on a.id = l.ajuste_id and a.empresa_id = l.empresa_id
 where a.estado = 'por_aprobar' and a.bodega_id = e.bodega_id and l.articulo_id = e.articulo_id and l.cantidad < 0
   and a.conteo_id is distinct from e.conteo_id)`;

const aLectura = (fila: Fila): LecturaDeMerma => ({
  articuloId: fila.articulo_id,
  falto: aDiezmilesimas(fila.falto),
  vendido: aDiezmilesimas(fila.vendido),
  hasta: new Date(fila.hasta),
  desde: fila.desde === null ? null : new Date(fila.desde),
  conteoAnteriorId: fila.anterior_id,
  hayConteoAnterior: fila.anterior_id !== null,
  articuloDelMargenId: fila.articulo_del_margen_id,
  porcentaje: fila.porcentaje,
  respaldo: fila.respaldo,
  margenPerdido: fila.margen_perdido,
  ajustePendiente: fila.ajuste_pendiente,
});

async function leer(consulta: SQL): Promise<LecturaDeMerma[]> {
  const { rows } = await transaccionEnCurso().execute<Fila>(consulta);
  return rows.map(aLectura);
}

const filaDe = ({ vendido, falto, tope, ...calculo }: CalculoDeMerma) => ({
  ...calculo,
  vendido: deDiezmilesimas(vendido),
  falto: deDiezmilesimas(falto),
  tope: deDiezmilesimas(tope),
});

export class CalculosDeMermaDrizzle implements RepositorioDeCalculosDeMerma {
  delConteo(conteoId: string): Promise<LecturaDeMerma[]> {
    const consulta = consultaEntreConteos({
      conteos: sql`c.id = ${conteoId}`,
      margen: margenDelArticulo(sql``),
      columnasDelMargen,
    });
    return leer(sql`select e.*, ${AJUSTE_PENDIENTE} as ajuste_pendiente from (${consulta}) e
      where e.articulo_del_margen_id is not null and e.falto > 0`);
  }

  delAjuste(ajusteId: string): Promise<LecturaDeMerma[]> {
    const guardado = sql`and am.id = (select k.articulo_del_margen_id from inventarios.calculos_de_merma k
      where k.ajuste_id = ${ajusteId} and k.articulo_id = x.articulo_id)`;
    const consulta = consultaEntreConteos({
      conteos: sql`c.id = (select conteo_id from inventarios.ajustes where id = ${ajusteId})`,
      margen: margenDelArticulo(guardado),
      columnasDelMargen,
    });
    return leer(sql`select e.conteo_id, e.articulo_id, e.falto, e.hasta, e.desde, e.anterior_id, e.vendido, e.respaldo,
        e.margen_perdido,
        false as ajuste_pendiente, k.articulo_del_margen_id,
        case when e.articulo_del_margen_id is null then null else k.porcentaje end as porcentaje
      from (${consulta}) e
      join inventarios.calculos_de_merma k on k.ajuste_id = ${ajusteId} and k.articulo_id = e.articulo_id`);
  }

  async guardar(ajusteId: string, calculos: readonly CalculoDeMerma[]): Promise<void> {
    if (calculos.length === 0) return;
    const empresaId = deLaTransaccion.empresa();
    await transaccionEnCurso()
      .insert(calculosDeMerma)
      .values(calculos.map((calculo) => ({ ...filaDe(calculo), ajusteId, empresaId })));
  }

  async actualizar(ajusteId: string, calculos: readonly CalculoDeMerma[]): Promise<void> {
    for (const calculo of calculos) {
      const { vendido, tope, sinMermaPor } = filaDe(calculo);
      await transaccionEnCurso()
        .update(calculosDeMerma)
        .set({ vendido, tope, sinMermaPor })
        .where(and(eq(calculosDeMerma.ajusteId, ajusteId), eq(calculosDeMerma.articuloId, calculo.articuloId)));
    }
  }
}
