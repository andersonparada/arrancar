import { and, asc, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RespaldoDelDocumento } from '../../aplicacion/puertos/puertos-de-baja-de-documentos.js';
import { documentos } from './documentos.tablas.js';
import { recibosDeFactura } from './recibos-de-factura.tablas.js';

const COLUMNAS = { id: documentos.id, serie: documentos.serie, numero: documentos.numero, estado: documentos.estado };

const delRespaldo = ({ id, serie, numero }: { id: string; serie: string | null; numero: string }) => ({
  id,
  etiqueta: serie ? `${serie}-${numero}` : numero,
});

/** Las facturas que alguna vez respaldaron el documento y, si él es una factura vigente, sus recibos. */
export async function respaldoDe(documento: typeof documentos.$inferSelect): Promise<RespaldoDelDocumento> {
  const transaccion = transaccionEnCurso();
  const facturas = await transaccion
    .select({ ...COLUMNAS, enlaceVigente: recibosDeFactura.vigente })
    .from(recibosDeFactura)
    .innerJoin(documentos, eq(documentos.id, recibosDeFactura.facturaId))
    .where(eq(recibosDeFactura.reciboId, documento.id));
  const vigente = facturas.find(({ enlaceVigente }) => enlaceVigente);
  const recibos = await transaccion
    .select(COLUMNAS)
    .from(recibosDeFactura)
    .innerJoin(documentos, eq(documentos.id, recibosDeFactura.reciboId))
    .where(and(eq(recibosDeFactura.facturaId, documento.id), sql`${recibosDeFactura.vigente}`))
    .orderBy(asc(recibosDeFactura.primeraLinea));
  return {
    factura: vigente ? delRespaldo(vigente) : null,
    recibos: recibos.map(delRespaldo),
    tuvoFacturas: facturas.length > 0,
  };
}
