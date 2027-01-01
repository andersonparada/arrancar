import { and, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FilaDeLiga } from '../../aplicacion/puertos/facturas.js';
import { facturasDeOrdenes } from './facturas.tablas.js';

/** Alguna entrada de un recibo de la línea todavía tiene algo sin devolver, ligar ni dar de baja. */
const ENTRADA_POR_FACTURAR = sql.raw(`exists (
          select 1 from compras.recepciones r
          join inventarios.movimientos m on m.documento_id = r.documento_de_inventario_id
          where r.estado = 'vigente' and m.vigente and m.tipo = 'entrada' and m.linea_de_origen_id = f.linea_de_orden_id
            and m.cantidad > coalesce((
                select sum(-s.cantidad) from inventarios.movimientos s
                join inventarios.documentos o on o.id = s.documento_id
                where s.movimiento_de_origen_id = m.id and s.vigente and o.estado = 'vigente'
                  and o.clase = 'devolucion_por_facturar'), 0)
              + coalesce((select sum(l.cantidad) from inventarios.renglones_de_facturas_de_entradas l
                where l.movimiento_id = m.id and l.vigente), 0)
              + coalesce((select sum(c.cantidad) from inventarios.cierres_de_entradas_por_facturar c
                where c.movimiento_id = m.id and c.vigente), 0))`);

/**
 * Partes que cobran (en quetzales) más de lo que de ellas hay ligado en bodega, con alguna entrada de un recibo de su
 * línea que todavía espera factura. Se lee con las bodegas de quien pregunta.
 */
export async function ligasPorLigarEnBodega(ordenId: string): Promise<Set<string>> {
  const { rows } = await transaccionEnCurso().execute<{ liga_id: string }>(
    sql`select distinct f.liga_id from compras.facturas_de_ordenes f
      join libro_de_compras.documentos d on d.id = f.documento_de_compra_id and d.estado = 'vigente'
      where f.orden_id = ${ordenId} and f.vigente and f.signo = 1 and d.moneda = 'GTQ' and d.tipo <> 'nota_de_debito'
        and f.costo > coalesce((
          select sum(g.costo_facturado) from inventarios.renglones_de_facturas_de_entradas g
          join inventarios.movimientos gm on gm.id = g.movimiento_id
          where g.vigente and g.linea_de_documento_id = f.linea_de_documento_id
            and gm.linea_de_origen_id = f.linea_de_orden_id), 0)
        and ${ENTRADA_POR_FACTURAR}`,
  );
  return new Set(rows.map((fila) => fila.liga_id));
}

export async function anotarLigaDeBodega(partes: readonly FilaDeLiga[], ligaDeBodegaId: string): Promise<void> {
  const { facturaDeEntradaId: primera, ligasDeBodegaPosteriores: posteriores } = facturasDeOrdenes;
  const yaEsta = sql`(${primera} is null or ${primera} = ${ligaDeBodegaId} or ${ligaDeBodegaId}::uuid = any(${posteriores}))`;
  for (const { ligaId, lineaDeOrdenId, lineaDeDocumentoId } of partes)
    await transaccionEnCurso()
      .update(facturasDeOrdenes)
      .set({
        facturaDeEntradaId: sql`coalesce(${primera}, ${ligaDeBodegaId}::uuid)`,
        ligasDeBodegaPosteriores: sql`case when ${yaEsta} then ${posteriores}
          else array_append(${posteriores}, ${ligaDeBodegaId}::uuid) end`,
      })
      .where(
        and(
          eq(facturasDeOrdenes.ligaId, ligaId),
          eq(facturasDeOrdenes.lineaDeOrdenId, lineaDeOrdenId),
          eq(facturasDeOrdenes.lineaDeDocumentoId, lineaDeDocumentoId),
          eq(facturasDeOrdenes.vigente, true),
        ),
      );
}
