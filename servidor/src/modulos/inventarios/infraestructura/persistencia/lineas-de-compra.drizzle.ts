import { eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { LineasDeCompra } from '../../aplicacion/puertos/lineas-de-compra.js';
import { aCentavosEnteros } from '../../dominio/decimales.js';
import type { LineaDeCompra } from '../../dominio/linea-de-compra.js';
import {
  aplicadoSql,
  costoDeLineaSql,
  descartadaSql,
  facturaEnSaldosSql,
  restoDeLineaSql,
} from './sql-de-lineas-de-compra.js';

const columnas = {
  lineaId: lineasDeDocumento.id,
  documentoId: lineasDeDocumento.documentoId,
  numeroDeLinea: lineasDeDocumento.numero,
  tipoDeDocumento: documentos.tipo,
  estado: documentos.estado,
  documentoAfectadoId: documentos.documentoAfectadoId,
  facturaAnteriorId: documentos.facturaAnteriorId,
  facturaEnSaldos: facturaEnSaldosSql,
  serie: documentos.serie,
  numero: documentos.numero,
  fechaEmision: documentos.fechaEmision,
  esInventario: lineasDeDocumento.esInventario,
  enPuente: lineasDeDocumento.enPuenteDeInventario,
  conceptoId: lineasDeDocumento.conceptoId,
  descripcion: lineasDeDocumento.descripcion,
  emisionDeLaFacturaAfectada: sql<string | null>`(select afectada.fecha_emision::text from ${documentos} as afectada
    where afectada.id = ${documentos.documentoAfectadoId})`,
  costo: costoDeLineaSql,
  ivaNoAcreditable: lineasDeDocumento.ivaNoAcreditable,
  aplicado: aplicadoSql,
  resto: restoDeLineaSql,
  descartada: descartadaSql,
};

/** Lee las líneas del libro de la empresa activa (la seguridad por empresa limita lo que se ve). */
export class LineasDeCompraDrizzle implements LineasDeCompra {
  /** Primero el documento y después la línea: el mismo orden que sigue quien anula el documento en el libro. */
  async bloquear(lineaIds: readonly string[]): Promise<void> {
    if (lineaIds.length === 0) return;
    await this.bloquearDocumentos(lineaIds);
    for (const id of [...new Set(lineaIds)].sort()) {
      await transaccionEnCurso().execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${`inventarios.linea:${id}`}, 0))`,
      );
    }
  }

  async buscar(lineaIds: readonly string[]): Promise<LineaDeCompra[]> {
    if (lineaIds.length === 0) return [];
    await this.bloquearDocumentos(lineaIds);
    const filas = await transaccionEnCurso()
      .select(columnas)
      .from(lineasDeDocumento)
      .innerJoin(documentos, eq(documentos.id, lineasDeDocumento.documentoId))
      .where(inArray(lineasDeDocumento.id, [...lineaIds]));
    return filas.map(({ costo, ivaNoAcreditable, aplicado, resto, estado, serie, numero, ...fila }) => ({
      ...fila,
      documentoVigente: estado === 'vigente',
      documento: serie ? `${serie}-${numero}` : numero,
      costoCentavos: aCentavosEnteros(costo),
      ivaNoAcreditableCentavos: aCentavosEnteros(ivaNoAcreditable),
      aplicadoCentavos: aCentavosEnteros(aplicado),
      restoCentavos: aCentavosEnteros(resto),
    }));
  }

  /**
   * Toma FOR SHARE de los documentos de las líneas, en orden, antes de leerlos: anular el documento (FOR UPDATE) espera
   * a esta operación y ve sus movimientos, o esta lee el documento ya anulado.
   */
  private async bloquearDocumentos(lineaIds: readonly string[]): Promise<void> {
    const deLasLineas = transaccionEnCurso()
      .select({ id: lineasDeDocumento.documentoId })
      .from(lineasDeDocumento)
      .where(inArray(lineasDeDocumento.id, [...lineaIds]));
    await transaccionEnCurso()
      .select({ id: documentos.id })
      .from(documentos)
      .where(inArray(documentos.id, deLasLineas))
      .orderBy(documentos.id)
      .for('share');
  }
}
