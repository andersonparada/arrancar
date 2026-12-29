import { and, eq, or, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-ventas/infraestructura/persistencia/documentos.tablas.js';
import type { NotasSobreLaFactura } from '../../aplicacion/puertos/puertos-de-notas-de-venta.js';
import type { SumasDeLaFactura } from '../../dominio/tope-de-rebajas.js';

const sumaDe = (condicion: ReturnType<typeof sql>) =>
  sql<string>`coalesce(sum(${documentos.total}) filter (where ${condicion}), 0)::text`;

/** Lee del Libro de ventas; la seguridad por empresa (RLS) limita lo que se ve. */
export class NotasSobreLaFacturaDrizzle implements NotasSobreLaFactura {
  async sumas(documentoDeLaFacturaId: string): Promise<SumasDeLaFactura> {
    const [fila] = await transaccionEnCurso()
      .select({
        factura: sumaDe(sql`${documentos.id} = ${documentoDeLaFacturaId}`),
        debitos: sumaDe(sql`${documentos.tipo} = 'nota_de_debito'`),
        rebajas: sumaDe(sql`${documentos.tipo} in ('nota_de_credito', 'nota_de_abono')`),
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
