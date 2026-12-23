import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { NotasDeLaFactura } from '../../aplicacion/puertos/notas-de-la-factura.js';
import type { NotaDeLaFactura } from '../../dominio/avisos-de-descarte.js';
import { descartesDeLineas } from './descartes.tablas.js';

type Fila = { serie: string | null; numero: string; sin_marca: boolean; descartada: boolean };

export class NotasDeLaFacturaDrizzle implements NotasDeLaFactura {
  /**
   * «Sin marca» es una línea que no es de inventario ni de activo fijo y a la que ningún descarte vigente le quitó la
   * marca: la nota ya descartada con su causa no falta.
   */
  async de(documentoId: string): Promise<NotaDeLaFactura[]> {
    const { rows } = await transaccionEnCurso().execute<Fila>(sql`
      select n.serie, n.numero,
             bool_or(not l.es_inventario and not l.es_activo_fijo and not q.quitada) as sin_marca,
             bool_or(q.quitada) as descartada
        from ${documentos} n
        join ${lineasDeDocumento} l on l.documento_id = n.id
       cross join lateral (select exists (select 1 from ${descartesDeLineas} d
                where d.linea_de_documento_id = l.id and d.vigente and d.quito_la_marca) as quitada) q
       where n.documento_afectado_id = ${documentoId}::uuid and n.tipo = 'nota_de_credito' and n.estado = 'vigente'
       group by n.id order by n.fecha_emision, n.id`);
    return rows.map(({ serie, numero, sin_marca, descartada }) => ({
      documento: serie ? `${serie}-${numero}` : numero,
      sinMarca: sin_marca,
      descartada,
    }));
  }
}
