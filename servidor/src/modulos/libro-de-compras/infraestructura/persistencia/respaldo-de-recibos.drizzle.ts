import { asc, eq, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  LineaDelRecibo,
  ReciboEnLaFactura,
  RepositorioDeRespaldos,
} from '../../aplicacion/puertos/puertos-de-respaldo.js';
import { documentos } from './documentos.tablas.js';
import { lineasDeDocumento } from './lineas-de-documento.tablas.js';
import { recibosDeFactura } from './recibos-de-factura.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RespaldoDeRecibosDrizzle implements RepositorioDeRespaldos {
  async lineas(reciboId: string): Promise<LineaDelRecibo[]> {
    const filas = await transaccionEnCurso()
      .select({
        lineaId: lineasDeDocumento.id,
        numero: lineasDeDocumento.numero,
        enPuente: lineasDeDocumento.enPuenteDeInventario,
        costoRebajado: lineasDeDocumento.costoRebajado,
      })
      .from(lineasDeDocumento)
      .where(eq(lineasDeDocumento.documentoId, reciboId))
      .orderBy(asc(lineasDeDocumento.numero));
    return filas.map(({ costoRebajado, ...fila }) => ({ ...fila, costoRebajadoCentavos: aCentavos(costoRebajado) }));
  }

  async enlazar(facturaId: string, recibos: readonly ReciboEnLaFactura[]): Promise<void> {
    const [factura] = await transaccionEnCurso()
      .update(documentos)
      .set({ procesadoEnDestinoEn: sql`now()` })
      .where(eq(documentos.id, facturaId))
      .returning({ empresaId: documentos.empresaId });
    await transaccionEnCurso()
      .insert(recibosDeFactura)
      .values(recibos.map((recibo) => ({ ...recibo, facturaId, empresaId: factura!.empresaId })));
  }

  async liberar(facturaId: string): Promise<void> {
    await transaccionEnCurso()
      .update(recibosDeFactura)
      .set({ vigente: false })
      .where(eq(recibosDeFactura.facturaId, facturaId));
  }

  async fijarRebajas(rebajas: readonly { lineaId: string; montoCentavos: number }[]): Promise<void> {
    for (const { lineaId, montoCentavos } of rebajas) {
      await transaccionEnCurso()
        .update(lineasDeDocumento)
        .set({ costoRebajado: deCentavos(montoCentavos) })
        .where(eq(lineasDeDocumento.id, lineaId));
    }
  }
}
