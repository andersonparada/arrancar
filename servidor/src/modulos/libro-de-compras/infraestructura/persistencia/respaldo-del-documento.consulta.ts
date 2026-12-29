import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RespaldoDelDocumento } from '../../aplicacion/puertos/puertos-de-baja-de-documentos.js';
import { documentos } from './documentos.tablas.js';

const COLUMNAS = { id: documentos.id, serie: documentos.serie, numero: documentos.numero, estado: documentos.estado };

const delRespaldo = ({ id, serie, numero }: { id: string; serie: string | null; numero: string }) => ({
  id,
  etiqueta: serie ? `${serie}-${numero}` : numero,
});

/** Las facturas que apuntan al documento y, si él es una factura vigente de un recibo, ese recibo. */
export async function respaldoDe(documento: typeof documentos.$inferSelect): Promise<RespaldoDelDocumento> {
  const transaccion = transaccionEnCurso();
  const facturas = await transaccion
    .select(COLUMNAS)
    .from(documentos)
    .where(eq(documentos.respaldaDocumentoId, documento.id));
  const vigente = facturas.find(({ estado }) => estado === 'vigente');
  const deLaFactura = documento.estado === 'vigente' ? documento.respaldaDocumentoId : null;
  const [recibo] = deLaFactura
    ? await transaccion.select(COLUMNAS).from(documentos).where(eq(documentos.id, deLaFactura))
    : [];
  return {
    factura: vigente ? delRespaldo(vigente) : null,
    recibo: recibo ? delRespaldo(recibo) : null,
    tuvoFacturas: facturas.length > 0,
  };
}
