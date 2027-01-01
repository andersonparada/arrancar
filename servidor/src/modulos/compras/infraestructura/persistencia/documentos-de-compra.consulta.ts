import { asc, desc, eq, exists, inArray, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import { recibosDeFactura } from '../../../libro-de-compras/infraestructura/persistencia/recibos-de-factura.tablas.js';
import type { DocumentoDeCompra, LineaDeDocumento } from '../../aplicacion/puertos/facturas.js';
import { aCentavos } from '../../dominio/liga-con-factura.js';

const respalda = () =>
  exists(
    transaccionEnCurso()
      .select({ id: recibosDeFactura.facturaId })
      .from(recibosDeFactura)
      .where(eq(recibosDeFactura.facturaId, documentos.id)),
  );

/** Cuántos documentos trae cada página. */
export const DOCUMENTOS_POR_PAGINA = 100;

const cabeceras = (condicion: SQL, saltar: number) =>
  transaccionEnCurso()
    .select({ documento: documentos, respaldaRecibos: respalda().mapWith(Boolean) })
    .from(documentos)
    .where(condicion)
    .orderBy(desc(documentos.fechaEmision), desc(documentos.creadoEn), desc(documentos.id))
    .limit(DOCUMENTOS_POR_PAGINA)
    .offset(saltar);

type Fila = typeof lineasDeDocumento.$inferSelect;

const lineaDe = (fila: Fila, enMoneda: boolean): LineaDeDocumento => ({
  lineaId: fila.id,
  numero: fila.numero,
  descripcion: fila.descripcion ?? '',
  total: aCentavos(fila.total),
  costo: aCentavos(fila.total) - aCentavos(fila.iva) + aCentavos(fila.ivaNoAcreditable),
  totalEnMoneda: enMoneda ? aCentavos(fila.totalEnMoneda) : null,
});

async function lineasDe(ids: string[]): Promise<Fila[]> {
  return transaccionEnCurso()
    .select()
    .from(lineasDeDocumento)
    .where(inArray(lineasDeDocumento.documentoId, ids))
    .orderBy(asc(lineasDeDocumento.numero));
}

/** Los documentos del Libro de compras como los necesita una liga, con sus líneas. */
export async function documentosDeCompra(condicion: SQL, { saltar = 0 } = {}): Promise<DocumentoDeCompra[]> {
  const filas = await cabeceras(condicion, saltar);
  if (filas.length === 0) return [];
  const lineas = await lineasDe(filas.map(({ documento }) => documento.id));
  return filas.map(({ documento, respaldaRecibos }) => ({
    id: documento.id,
    tipo: documento.tipo,
    numero: documento.serie ? `${documento.serie}-${documento.numero}` : documento.numero,
    fecha: documento.fechaEmision,
    vigente: documento.estado === 'vigente',
    proveedorId: documento.proveedorId,
    moneda: documento.moneda,
    documentoAfectadoId: documento.documentoAfectadoId,
    respaldaRecibos,
    lineas: lineas.filter((l) => l.documentoId === documento.id).map((l) => lineaDe(l, documento.moneda !== 'GTQ')),
  }));
}
