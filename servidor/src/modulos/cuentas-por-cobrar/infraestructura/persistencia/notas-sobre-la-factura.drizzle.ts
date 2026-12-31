import { and, eq, or, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-ventas/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-ventas/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { NotasSobreLaFactura } from '../../aplicacion/puertos/puertos-de-notas-de-venta.js';
import type { ClaseFiscalDeProducto } from '../../dominio/producto.js';
import type { SumasDeLaFactura } from '../../dominio/tope-de-rebajas.js';
import { notasRechazadasPorLaSat } from './notas-rechazadas.tablas.js';

/** El total del documento o, si se pide una clase fiscal, el de sus líneas de esa clase. */
const montoDe = (claseFiscal?: ClaseFiscalDeProducto) =>
  claseFiscal
    ? sql`(select sum(l.total) from ${lineasDeDocumento} l
        where l.documento_id = ${documentos.id} and l.empresa_id = ${documentos.empresaId}
          and l.clase_fiscal = ${claseFiscal})`
    : sql`${documentos.total}`;

const sumaDe = (monto: SQL, condicion: SQL) =>
  sql<string>`coalesce(sum(${monto}) filter (where ${condicion}), 0)::text`;

/**
 * La nota de crédito o de abono que la SAT rechazó ya no está vigente en el Libro, pero al cliente se le sigue
 * rebajando mientras no se vuelva a cobrar ni la reemplace otra.
 */
const rechazadaSinResolver = sql`exists (select 1 from ${notasRechazadasPorLaSat} r
  where r.documento_de_libro_id = ${documentos.id} and r.empresa_id = ${documentos.empresaId}
    and r.sin_rebajar_en is not null and r.nueva_certificacion_id is null
    and (r.decision is null or r.decision = 'mantener'))`;

/** Lee del Libro de ventas; la seguridad por empresa (RLS) limita lo que se ve. */
export class NotasSobreLaFacturaDrizzle implements NotasSobreLaFactura {
  async sumas(documentoDeLaFacturaId: string, claseFiscal?: ClaseFiscalDeProducto): Promise<SumasDeLaFactura> {
    const monto = montoDe(claseFiscal);
    const [fila] = await transaccionEnCurso()
      .select({
        factura: sumaDe(monto, sql`${documentos.id} = ${documentoDeLaFacturaId}`),
        debitos: sumaDe(monto, sql`${documentos.tipo} = 'nota_de_debito'`),
        rebajas: sumaDe(monto, sql`${documentos.tipo} in ('nota_de_credito', 'nota_de_abono')`),
      })
      .from(documentos)
      .where(
        and(
          or(eq(documentos.id, documentoDeLaFacturaId), eq(documentos.documentoAfectadoId, documentoDeLaFacturaId)),
          or(eq(documentos.estado, 'vigente'), rechazadaSinResolver),
        ),
      );
    return {
      facturaCentavos: aCentavos(fila!.factura),
      debitosCentavos: aCentavos(fila!.debitos),
      rebajasCentavos: aCentavos(fila!.rebajas),
    };
  }
}
