import { and, desc, eq, gt, inArray, isNotNull, sql, or } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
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
  async sustituidas(autorizaciones: string[]): Promise<{ autorizacion: string; sustituta: string }[]> {
    const nueva = alias(s, 'nueva');
    const mismoDocumento = and(
      eq(nueva.recursoDueno, s.recursoDueno),
      eq(nueva.documentoDuenoId, s.documentoDuenoId),
      eq(nueva.operacion, 'emitir'),
      eq(nueva.estado, 'certificada'),
      gt(nueva.creadoEn, s.creadoEn),
    );
    return transaccionEnCurso()
      .select({
        autorizacion: sql<string>`${s.autorizacion}`,
        sustituta: sql<string>`coalesce(${s.sustitutaExterna}, ${nueva.serie} || '-' || ${nueva.numero})`,
      })
      .from(s)
      .leftJoin(nueva, mismoDocumento)
      .where(
        and(
          inArray(s.autorizacion, autorizaciones),
          isNotNull(s.sustituidaEn),
          or(isNotNull(s.sustitutaExterna), isNotNull(nueva.id)),
        ),
      );
  }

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
