import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  FiltrosDeExistenciasValuadas,
  LecturasDeExistenciasValuadas,
  RenglonValuado,
} from '../../aplicacion/reportes/puertos-de-reportes.js';
import { costoUnitarioDe, valorDe } from '../../dominio/costeo/escalas.js';
import { aCentavosEnteros, aDiezmilesimas, aMillonesimas } from '../../dominio/decimales.js';
import type { TipoDeInventario } from '../../dominio/tipos-de-inventario.js';

type FilaCruda = {
  articulo_codigo: string;
  articulo_nombre: string;
  tipo_de_inventario: TipoDeInventario;
  categoria_nombre: string;
  bodega_nombre: string;
  en_transito: boolean;
  cantidad: string;
  saldo_cantidad: string | null;
  saldo_valor: string | null;
  costo_unitario: string | null;
  valor: string | null;
};

const y = (condiciones: SQL[]): SQL => (condiciones.length ? sql`and ${sql.join(condiciones, sql` and `)}` : sql``);

/** Los filtros del reporte sobre el artículo (`a`) y la bodega de la fila (`bodega`). */
function condicionesDe(filtros: FiltrosDeExistenciasValuadas, bodega: SQL): SQL[] {
  const condiciones: SQL[] = [];
  if (filtros.bodegaId) condiciones.push(sql`${bodega} = ${filtros.bodegaId}`);
  if (filtros.tipoDeInventario) condiciones.push(sql`a.tipo_de_inventario = ${filtros.tipoDeInventario}`);
  if (filtros.categoriaId) condiciones.push(sql`a.categoria_id = ${filtros.categoriaId}`);
  return condiciones;
}

function aRenglon(fila: FilaCruda): RenglonValuado {
  const cantidad = aDiezmilesimas(fila.cantidad);
  const delCierre = fila.valor !== null && fila.costo_unitario !== null;
  const saldoCantidad = aDiezmilesimas(fila.saldo_cantidad ?? '0');
  const costoUnitario = delCierre
    ? aMillonesimas(fila.costo_unitario!)
    : saldoCantidad > 0n
      ? costoUnitarioDe(aCentavosEnteros(fila.saldo_valor ?? '0'), saldoCantidad)
      : 0n;
  return {
    articuloCodigo: fila.articulo_codigo,
    articuloNombre: fila.articulo_nombre,
    tipoDeInventario: fila.tipo_de_inventario,
    categoriaNombre: fila.categoria_nombre,
    bodegaNombre: fila.bodega_nombre,
    enTransito: fila.en_transito,
    cantidad,
    costoUnitario,
    valor: delCierre ? aCentavosEnteros(fila.valor!) : valorDe(costoUnitario, cantidad),
  };
}

/** Lo último que dice el kardex de cada artículo al corte: su cantidad y su valor (el costo es un precio). */
const saldosAlCorte = (corte: string): SQL => sql`
  select distinct on (m.articulo_id) m.articulo_id, m.saldo_cantidad, m.saldo_valor
  from inventarios.movimientos m
  where m.vigente and m.fecha <= ${corte}::date
  order by m.articulo_id, m.fecha desc, m.orden_del_dia desc, m.secuencia desc`;

/** Lo que había en cada bodega: la suma de los movimientos vigentes, unidos a sus documentos (R-3). */
const enBodegaAlCorte = (corte: string): SQL => sql`
  select m.articulo_id, m.bodega_id, sum(m.cantidad) as cantidad, false as en_transito
  from inventarios.movimientos m join inventarios.documentos d on d.id = m.documento_id
  where m.vigente and m.fecha <= ${corte}::date and m.bodega_id is not null
  group by m.articulo_id, m.bodega_id having sum(m.cantidad) > 0`;

/** Lo que salió de una bodega en un traslado vigente y a esa fecha aún no tenía su recepción: viaja entre bodegas. */
const viajandoAlCorte = (corte: string, conTransito: boolean): SQL => sql`
  select m.articulo_id, d.bodega_id, -sum(m.cantidad) as cantidad, true as en_transito
  from inventarios.movimientos m join inventarios.documentos d on d.id = m.documento_id
  where ${conTransito} and m.vigente and d.clase = 'salida_de_traslado' and d.estado = 'vigente'
    and d.fecha <= ${corte}::date
    and not exists (
      select 1 from inventarios.documentos r
      where r.documento_relacionado_id = d.id and r.clase = 'entrada_de_traslado'
        and r.estado = 'vigente' and r.fecha <= ${corte}::date)
  group by m.articulo_id, d.bodega_id having -sum(m.cantidad) > 0`;

const consultaAlCorte = (filtros: FiltrosDeExistenciasValuadas, conTransito: boolean): SQL => sql`
  with saldos as (${saldosAlCorte(filtros.corte)}),
    en_bodega as (${enBodegaAlCorte(filtros.corte)}),
    viajando as (${viajandoAlCorte(filtros.corte, conTransito)})
  select a.codigo as articulo_codigo, a.nombre as articulo_nombre, a.tipo_de_inventario,
    c.nombre as categoria_nombre, b.nombre as bodega_nombre, p.en_transito, p.cantidad,
    s.saldo_cantidad, s.saldo_valor, null as costo_unitario, null as valor
  from (select * from en_bodega union all select * from viajando) p
  join saldos s on s.articulo_id = p.articulo_id
  join inventarios.articulos a on a.id = p.articulo_id
  join inventarios.categorias c on c.id = a.categoria_id
  join inventarios.bodegas b on b.id = p.bodega_id
  where true ${y(condicionesDe(filtros, sql`p.bodega_id`))}
  order by a.codigo, b.nombre, p.en_transito`;

/**
 * Existencias valuadas. La foto de un cierre sale de `existencias_al_cierre` (con su seguridad por bodega); a otra
 * fecha, de los movimientos unidos a sus documentos (R-3), con el costo unitario de la empresa en esa fecha: un precio,
 * que no revela cantidades de otras bodegas.
 */
export class LecturasDeExistenciasValuadasDrizzle implements LecturasDeExistenciasValuadas {
  async alCierre(periodo: string, filtros: FiltrosDeExistenciasValuadas): Promise<RenglonValuado[]> {
    const { rows } = await transaccionEnCurso().execute<FilaCruda>(sql`
      select a.codigo as articulo_codigo, a.nombre as articulo_nombre, e.tipo_de_inventario,
        c.nombre as categoria_nombre, b.nombre as bodega_nombre, e.en_transito_interno as en_transito,
        e.cantidad, null as saldo_cantidad, null as saldo_valor, e.costo_unitario, e.valor
      from inventarios.existencias_al_cierre e
      join inventarios.articulos a on a.id = e.articulo_id
      join inventarios.categorias c on c.id = a.categoria_id
      join inventarios.bodegas b on b.id = e.bodega_id
      where e.periodo = ${periodo}::date and e.vigente ${y(condicionesDe(filtros, sql`e.bodega_id`))}
      order by a.codigo, b.nombre, e.en_transito_interno`);
    return rows.map(aRenglon);
  }

  async alCorte(filtros: FiltrosDeExistenciasValuadas, conTransito: boolean): Promise<RenglonValuado[]> {
    const { rows } = await transaccionEnCurso().execute<FilaCruda>(consultaAlCorte(filtros, conTransito));
    return rows.map(aRenglon);
  }
}
