import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ExistenciaDeLaBodega } from '../../aplicacion/puertos/repositorio-de-conteos.js';
import { aDiezmilesimas } from '../../dominio/decimales.js';
import { SIN_LOTE } from './existencias.tablas.js';

interface FilaDeExistencia extends Record<string, unknown> {
  articulo_id: string;
  lote_id: string | null;
  cantidad: string;
}

/**
 * La existencia de cada línea del conteo cuando se contó: su teórica más los movimientos vigentes de la bodega, el
 * artículo y el lote con `creado_en` después de congelar y hasta `contado_en` (`hasta` para la línea que nadie contó), menos los movimientos
 * ya incluidos en la teórica cuyo documento se anuló en ese mismo lapso.
 */
export async function existenciaDeLasLineasDeConteo(conteoId: string, hasta: Date): Promise<ExistenciaDeLaBodega[]> {
  const limite = sql`coalesce(l.contado_en, ${hasta.toISOString()}::timestamptz)`;
  const { rows } = await transaccionEnCurso().execute<FilaDeExistencia>(sql`
    select l.articulo_id, l.lote_id,
           l.existencia_teorica
           + coalesce((
             select sum(m.cantidad) from inventarios.movimientos m
              where m.bodega_id = c.bodega_id and m.articulo_id = l.articulo_id
                and coalesce(m.lote_id, ${SIN_LOTE}::uuid) = l.lote_clave and m.vigente
                and m.creado_en > c.congelado_en
                and m.creado_en <= ${limite}), 0)
           - ${anuladosDuranteElConteo(limite)} as cantidad
      from inventarios.lineas_de_conteo l
      join inventarios.conteos c on c.id = l.conteo_id and c.empresa_id = l.empresa_id
     where l.conteo_id = ${conteoId}::uuid`);
  return rows.map((fila) => ({
    articuloId: fila.articulo_id,
    loteId: fila.lote_id,
    cantidad: aDiezmilesimas(fila.cantidad),
  }));
}

/** Lo que la teórica ya incluía (`creado_en <= congelado_en`) y se anuló después, hasta el límite de la línea. */
const anuladosDuranteElConteo = (limite: SQL) => sql`coalesce((
             select sum(m.cantidad) from inventarios.movimientos m
              join inventarios.documentos d on d.id = m.documento_id and d.empresa_id = m.empresa_id
              where m.bodega_id = c.bodega_id and m.articulo_id = l.articulo_id
                and coalesce(m.lote_id, ${SIN_LOTE}::uuid) = l.lote_clave and not m.vigente
                and m.creado_en <= c.congelado_en
                and d.anulado_en > c.congelado_en and d.anulado_en <= ${limite}), 0)`;
