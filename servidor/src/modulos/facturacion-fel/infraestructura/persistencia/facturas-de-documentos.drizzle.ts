import { and, desc, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DuenoDeSolicitud } from '../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type { FacturasDeDocumentos, SolicitudConArchivos } from '../../aplicacion/puertos/facturas-de-documentos.js';
import { conexiones } from './conexiones.tablas.js';
import { solicitudes as s } from './solicitudes.tablas.js';

const COLUMNAS = {
  solicitudId: s.id,
  conexionId: s.conexionId,
  estado: s.estado,
  motivoDeRevision: s.motivoDeRevision,
  motivoDeRechazo: s.motivoDeRechazo,
  motivoDeLaSat: s.motivoDeLaSat,
  errorDeEntrega: s.errorDeEntrega,
  serie: s.serie,
  numero: s.numero,
  autorizacion: s.autorizacion,
  esDePractica: conexiones.esDePractica,
  conexionDetenida: sql<boolean>`${conexiones.detenidaEn} is not null`,
  pdfArchivoId: s.pdfArchivoId,
  xmlArchivoId: s.xmlArchivoId,
  atendida: sql<boolean>`${s.atendidaEn} is not null`,
};

export class FacturasDeDocumentosDrizzle implements FacturasDeDocumentos {
  async ultima(
    { recurso, documentoId }: DuenoDeSolicitud,
    operacion: 'emitir' | 'anular' = 'emitir',
  ): Promise<SolicitudConArchivos | null> {
    const [fila] = await transaccionEnCurso()
      .select(COLUMNAS)
      .from(s)
      .innerJoin(conexiones, eq(conexiones.id, s.conexionId))
      .where(and(eq(s.recursoDueno, recurso), eq(s.documentoDuenoId, documentoId), eq(s.operacion, operacion)))
      .orderBy(desc(s.creadoEn), desc(s.id))
      .limit(1);
    return (fila as SolicitudConArchivos | undefined) ?? null;
  }
}
