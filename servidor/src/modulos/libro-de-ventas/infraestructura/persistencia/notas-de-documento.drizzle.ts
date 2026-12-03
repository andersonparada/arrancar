import { and, asc, eq, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { NotaDeLaFacturaDto } from '../../aplicacion/dto/documento-de-venta.dto.js';
import { documentos } from './documentos.tablas.js';

export /** Las notas (de cualquier clase, vigentes o anuladas) que corrigen al documento. */
async function notasDe(documentoId: string): Promise<NotaDeLaFacturaDto[]> {
  const filas = await transaccionEnCurso()
    .select({
      id: documentos.id,
      tipo: documentos.tipo,
      serie: documentos.serie,
      numero: documentos.numero,
      fechaEmision: documentos.fechaEmision,
      total: documentos.total,
      estado: documentos.estado,
    })
    .from(documentos)
    .where(eq(documentos.documentoAfectadoId, documentoId))
    .orderBy(asc(documentos.fechaEmision), asc(documentos.creadoEn));
  return filas;
}

export /** Suma de las notas de una clase que siguen vigentes: lo que ya corrigieron de la factura. */
async function sumaDeNotasVigentes(facturaId: string, tipo: 'nota_de_credito' | 'nota_de_debito') {
  const [suma] = await transaccionEnCurso()
    .select({
      total: sql<string>`coalesce(sum(${documentos.total}), 0)::text`,
      iva: sql<string>`coalesce(sum(${documentos.iva}), 0)::text`,
      cantidad: sql<string>`count(*)::text`,
    })
    .from(documentos)
    .where(
      and(eq(documentos.documentoAfectadoId, facturaId), eq(documentos.estado, 'vigente'), eq(documentos.tipo, tipo)),
    );
  return { total: aCentavos(suma!.total), iva: aCentavos(suma!.iva), cantidad: Number(suma!.cantidad) };
}
