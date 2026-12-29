import { and, eq, or, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-ventas/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-ventas/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { NotasSobreLaFactura } from '../../aplicacion/puertos/puertos-de-notas-de-venta.js';
import type { ClaseFiscalDeProducto } from '../../dominio/producto.js';
import type { SumasDeLaFactura } from '../../dominio/tope-de-rebajas.js';

/** El total del documento o, si se pide una clase fiscal, el de sus líneas de esa clase. */
const montoDe = (claseFiscal?: ClaseFiscalDeProducto) =>
  claseFiscal
    ? sql`(select sum(l.total) from ${lineasDeDocumento} l
        where l.documento_id = ${documentos.id} and l.empresa_id = ${documentos.empresaId}
          and l.clase_fiscal = ${claseFiscal})`
    : sql`${documentos.total}`;

const sumaDe = (monto: SQL, condicion: SQL) =>
  sql<string>`coalesce(sum(${monto}) filter (where ${condicion}), 0)::text`;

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
          eq(documentos.estado, 'vigente'),
        ),
      );
    return {
      facturaCentavos: aCentavos(fila!.factura),
      debitosCentavos: aCentavos(fila!.debitos),
      rebajasCentavos: aCentavos(fila!.rebajas),
    };
  }
}
