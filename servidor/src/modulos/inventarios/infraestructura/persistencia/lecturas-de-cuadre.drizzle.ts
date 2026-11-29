import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import {
  REVISIONES_DEL_CUADRE,
  type DiferenciaDelCuadre,
  type LecturasDeCuadre,
} from '../../aplicacion/reportes/puertos-de-reportes.js';

type FilaCruda = {
  codigo: string;
  nombre: string;
  bodega: string | null;
  lote: string | null;
  esperado: string;
  encontrado: string;
};

const SIN_LOTE = '00000000-0000-0000-0000-000000000000';

const aDiferencia = (revision: string) => (fila: FilaCruda) => ({
  revision,
  articuloCodigo: fila.codigo,
  articuloNombre: fila.nombre,
  bodegaNombre: fila.bodega,
  loteCodigo: fila.lote,
  esperado: fila.esperado,
  encontrado: fila.encontrado,
});

/** Lo que dicen las cachés contra lo que suman los movimientos vigentes. Lee toda la empresa, sin alcance por bodega. */
export class LecturasDeCuadreDrizzle implements LecturasDeCuadre {
  async diferencias(): Promise<DiferenciaDelCuadre[]> {
    return [
      ...(await this.existencias()).map(aDiferencia(REVISIONES_DEL_CUADRE.existencias)),
      ...(await this.saldos()).map(aDiferencia(REVISIONES_DEL_CUADRE.saldos)),
      ...(await this.capas()).map(aDiferencia(REVISIONES_DEL_CUADRE.capas)),
      ...(await this.transito()).map(aDiferencia(REVISIONES_DEL_CUADRE.transito)),
    ];
  }

  /** `existencias` contra la suma de los movimientos de cada bodega, artículo y lote. */
  private async existencias(): Promise<FilaCruda[]> {
    const { rows } = await transaccionEnCurso().execute<FilaCruda>(sql`
      with suma as (
        select m.articulo_id, m.bodega_id, coalesce(m.lote_id, ${SIN_LOTE}::uuid) as lote_clave, sum(m.cantidad) as cantidad
        from inventarios.movimientos m where m.vigente and m.bodega_id is not null
        group by 1, 2, 3)
      select a.codigo, a.nombre, b.nombre as bodega, l.codigo as lote,
        coalesce(s.cantidad, 0)::text as esperado, coalesce(e.cantidad, 0)::text as encontrado
      from inventarios.existencias e
      full join suma s on s.articulo_id = e.articulo_id and s.bodega_id = e.bodega_id and s.lote_clave = e.lote_clave
      join inventarios.articulos a on a.id = coalesce(e.articulo_id, s.articulo_id)
      join inventarios.bodegas b on b.id = coalesce(e.bodega_id, s.bodega_id)
      left join inventarios.lotes l on l.id = nullif(coalesce(e.lote_clave, s.lote_clave), ${SIN_LOTE}::uuid)
      where coalesce(e.cantidad, 0) <> coalesce(s.cantidad, 0)
      order by a.codigo, b.nombre`);
    return rows;
  }

  /** `saldos_de_articulos` contra el saldo del último movimiento vigente de cada artículo. */
  private async saldos(): Promise<FilaCruda[]> {
    const { rows } = await transaccionEnCurso().execute<FilaCruda>(sql`
      with ultimo as (
        select distinct on (m.articulo_id) m.articulo_id, m.saldo_cantidad, m.saldo_valor
        from inventarios.movimientos m where m.vigente
        order by m.articulo_id, m.fecha desc, m.orden_del_dia desc, m.secuencia desc)
      select a.codigo, a.nombre, null as bodega, null as lote,
        concat(coalesce(u.saldo_cantidad, 0), ' / ', coalesce(u.saldo_valor, 0)) as esperado,
        concat(coalesce(s.cantidad, 0), ' / ', coalesce(s.valor, 0)) as encontrado
      from inventarios.saldos_de_articulos s
      full join ultimo u on u.articulo_id = s.articulo_id
      join inventarios.articulos a on a.id = coalesce(s.articulo_id, u.articulo_id)
      where coalesce(s.cantidad, 0) <> coalesce(u.saldo_cantidad, 0) or coalesce(s.valor, 0) <> coalesce(u.saldo_valor, 0)
      order by a.codigo`);
    return rows;
  }

  /**
   * Lo que queda en las capas vigentes de un artículo contra su saldo, en cantidad y en valor. Solo con PEPS vigente: al
   * pasar a promedio las capas quedan en cero por diseño.
   */
  private async capas(): Promise<FilaCruda[]> {
    const { rows } = await transaccionEnCurso().execute<FilaCruda>(sql`
      select a.codigo, a.nombre, null as bodega, null as lote,
        concat(s.cantidad, ' / ', s.valor) as esperado, concat(c.cantidad, ' / ', c.valor) as encontrado
      from (select articulo_id, sum(cantidad_restante) as cantidad, sum(valor_restante) as valor
              from inventarios.capas where vigente group by articulo_id) c
      join inventarios.saldos_de_articulos s on s.articulo_id = c.articulo_id
      join inventarios.articulos a on a.id = c.articulo_id
      where (c.cantidad, c.valor) is distinct from (s.cantidad, s.valor)
        and (select metodo from inventarios.metodos_de_costeo where desde <= current_date order by desde desc limit 1) = 'peps'
      order by a.codigo`);
    return rows;
  }

  /** Lo que viaja entre bodegas no está en ninguna: existencias más tránsito son el saldo del artículo en la empresa. */
  private async transito(): Promise<FilaCruda[]> {
    const { rows } = await transaccionEnCurso().execute<FilaCruda>(sql`
      select a.codigo, a.nombre, null as bodega, null as lote, s.cantidad::text as esperado,
        (coalesce(e.suma, 0) + coalesce(t.suma, 0))::text as encontrado
      from inventarios.saldos_de_articulos s
      join inventarios.articulos a on a.id = s.articulo_id
      left join (select articulo_id, sum(cantidad) as suma from inventarios.existencias group by 1) e
        on e.articulo_id = s.articulo_id
      left join (select m.articulo_id, sum(-m.cantidad) as suma
                   from inventarios.movimientos m join inventarios.documentos d on d.id = m.documento_id
                  where m.vigente and d.estado_de_traslado = 'en_transito' group by 1) t
        on t.articulo_id = s.articulo_id
      where coalesce(e.suma, 0) + coalesce(t.suma, 0) <> s.cantidad
      order by a.codigo`);
    return rows;
  }
}
