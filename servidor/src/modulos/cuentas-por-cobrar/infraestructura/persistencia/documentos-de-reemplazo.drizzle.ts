import { and, asc, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { ajustes } from '../../../inventarios/infraestructura/persistencia/ajustes.tablas.js';
import { documentos } from '../../../inventarios/infraestructura/persistencia/documentos.tablas.js';
import type { DocumentoDeInventarioDeVentaDto } from '../../aplicacion/dto/venta.dto.js';

const COLUMNAS = {
  documentoId: documentos.id,
  clase: documentos.clase,
  numero: documentos.numero,
  numeroDeAjuste: ajustes.numero,
  estado: documentos.estado,
  ajusteId: documentos.ajusteId,
  requiereFactura: documentos.requiereFactura,
};

/**
 * Los ajustes y salidas especiales que reemplazaron la salida de una venta anulada, también los anulados. La seguridad
 * por bodega de Inventarios (RLS) los esconde a quien no la ve; nunca se leen costos.
 */
export async function documentosDeReemplazo(ventaId: string): Promise<DocumentoDeInventarioDeVentaDto[]> {
  const filas = await transaccionEnCurso()
    .select(COLUMNAS)
    .from(documentos)
    .leftJoin(ajustes, eq(ajustes.id, documentos.ajusteId))
    .where(
      and(
        eq(documentos.moduloDeOrigen, 'cuentas-por-cobrar'),
        eq(documentos.documentoDeOrigenId, ventaId),
        inArray(documentos.clase, ['ajuste', 'salida_especial']),
      ),
    )
    .orderBy(asc(documentos.creadoEn));
  return filas.map(({ numeroDeAjuste, clase, ...fila }) => ({
    ...fila,
    clase: clase as DocumentoDeInventarioDeVentaDto['clase'],
    numero: numeroDeAjuste ?? fila.numero,
  }));
}
