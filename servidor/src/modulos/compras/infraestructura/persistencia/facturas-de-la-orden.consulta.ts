import { and, asc, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import type { FacturaLigadaDto } from '../../aplicacion/dto/factura.dto.js';
import { facturasDeOrdenes } from './facturas.tablas.js';
import { lineasDeOrdenes } from './lineas.tablas.js';

const filasDe = (ordenId: string) =>
  transaccionEnCurso()
    .select({ liga: facturasDeOrdenes, documento: documentos, descripcion: lineasDeOrdenes.descripcion })
    .from(facturasDeOrdenes)
    .innerJoin(documentos, eq(documentos.id, facturasDeOrdenes.documentoDeCompraId))
    .innerJoin(lineasDeOrdenes, eq(lineasDeOrdenes.id, facturasDeOrdenes.lineaDeOrdenId))
    .where(
      and(
        eq(facturasDeOrdenes.ordenId, ordenId),
        eq(facturasDeOrdenes.vigente, true),
        eq(documentos.estado, 'vigente'),
      ),
    )
    .orderBy(asc(documentos.fechaEmision), asc(sql`${facturasDeOrdenes.ligaId}`), asc(lineasDeOrdenes.numero));

type Fila = Awaited<ReturnType<typeof filasDe>>[number];

const cabeceraDe = ({ liga, documento }: Fila): FacturaLigadaDto => ({
  ligaId: liga.ligaId,
  documentoId: documento.id,
  tipo: documento.tipo,
  numero: documento.serie ? `${documento.serie}-${documento.numero}` : documento.numero,
  fecha: documento.fechaEmision,
  partes: [],
  porLigarEnBodega: false,
});

/** Lo ligado a la orden, agrupado como se ligó; lo de documentos anulados no cuenta. */
export async function facturasDeLaOrden(ordenId: string): Promise<FacturaLigadaDto[]> {
  const porLiga = new Map<string, FacturaLigadaDto>();
  for (const fila of await filasDe(ordenId)) {
    const factura = porLiga.get(fila.liga.ligaId) ?? cabeceraDe(fila);
    const { lineaDeOrdenId, cantidad, total, repone } = fila.liga;
    factura.partes.push({ lineaDeOrdenId, descripcion: fila.descripcion, cantidad, total, repone });
    porLiga.set(fila.liga.ligaId, factura);
  }
  return [...porLiga.values()];
}
