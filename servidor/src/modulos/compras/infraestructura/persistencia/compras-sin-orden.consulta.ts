import { and, desc, eq, gte, inArray, lte, notExists, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import { recibosDeFactura } from '../../../libro-de-compras/infraestructura/persistencia/recibos-de-factura.tablas.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { RangoDeFechas } from '../../aplicacion/puertos/reportes.js';
import { aCentavos } from '../../dominio/liga-con-factura.js';
import { RepositorioDeFacturasDrizzle } from './repositorio-de-facturas.drizzle.js';

/** Cuántos documentos, los más nuevos, entran en el reporte. */
export const DOCUMENTOS_DEL_REPORTE = 2000;
/** El tope de la función que suma lo ligado. */
const LINEAS_POR_CONSULTA = 2000;

/** Sin notas, y sin la factura que solo cubre recibos: esos se ligan por el recibo. */
const delRango = ({ desde, hasta }: RangoDeFechas) =>
  and(
    eq(documentos.estado, 'vigente'),
    gte(documentos.fechaEmision, desde),
    lte(documentos.fechaEmision, hasta),
    sql`${documentos.tipo} not in ('nota_de_credito', 'nota_de_debito')`,
    notExists(
      transaccionEnCurso()
        .select({ id: recibosDeFactura.facturaId })
        .from(recibosDeFactura)
        .where(eq(recibosDeFactura.facturaId, documentos.id)),
    ),
  );

const cabeceras = (rango: RangoDeFechas) =>
  transaccionEnCurso()
    .select({ documento: documentos, proveedor: terceros.nombreMostrar })
    .from(documentos)
    .innerJoin(proveedores, eq(proveedores.id, documentos.proveedorId))
    .innerJoin(terceros, eq(terceros.id, proveedores.terceroId))
    .where(delRango(rango))
    .orderBy(desc(documentos.fechaEmision), desc(documentos.id))
    .limit(DOCUMENTOS_DEL_REPORTE + 1);

/** Lo ligado de cada documento en todas las órdenes de la empresa, las vea o no quien pregunta. */
async function ligadoPorDocumento(documentoIds: string[]): Promise<Map<string, bigint>> {
  const lineas = await transaccionEnCurso()
    .select({ id: lineasDeDocumento.id, documentoId: lineasDeDocumento.documentoId })
    .from(lineasDeDocumento)
    .where(inArray(lineasDeDocumento.documentoId, documentoIds));
  const facturas = new RepositorioDeFacturasDrizzle();
  const porDocumento = new Map<string, bigint>();
  for (let desde = 0; desde < lineas.length; desde += LINEAS_POR_CONSULTA) {
    const tanda = lineas.slice(desde, desde + LINEAS_POR_CONSULTA);
    const ligado = await facturas.ligado(tanda.map((l) => l.id));
    for (const { id, documentoId } of tanda)
      porDocumento.set(documentoId, (porDocumento.get(documentoId) ?? 0n) + (ligado.get(id)?.total ?? 0n));
  }
  return porDocumento;
}

export async function comprasDelLibro(rango: RangoDeFechas) {
  const todas = await cabeceras(rango);
  const filas = todas.slice(0, DOCUMENTOS_DEL_REPORTE);
  const recortado = todas.length > filas.length;
  if (filas.length === 0) return { documentos: [], recortado };
  const ligado = await ligadoPorDocumento(filas.map(({ documento }) => documento.id));
  return {
    recortado,
    documentos: filas.map(({ documento, proveedor }) => ({
      fecha: documento.fechaEmision,
      tipo: documento.tipo,
      numero: documento.serie ? `${documento.serie}-${documento.numero}` : documento.numero,
      proveedor,
      total: aCentavos(documento.total),
      ligado: ligado.get(documento.id) ?? 0n,
    })),
  };
}
