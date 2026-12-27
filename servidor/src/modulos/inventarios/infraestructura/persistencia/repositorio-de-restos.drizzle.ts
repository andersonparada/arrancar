import { and, asc, eq, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { NuevoResto, RepositorioDeRestos, Resto } from '../../aplicacion/puertos/repositorio-de-restos.js';
import type { DevolucionDeDescarte } from '../../aplicacion/puertos/repositorio-de-descartes.js';
import { aCentavosEnteros, deCentavosEnteros } from '../../dominio/decimales.js';
import type { RestoDelDocumento } from '../../dominio/errores-de-restos.js';
import { restosDescartados } from './restos.tablas.js';

export class RepositorioDeRestosDrizzle implements RepositorioDeRestos {
  async agregar({ documentoId, lineaId, montoCentavos, ...resto }: NuevoResto): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .insert(restosDescartados)
      .values({
        ...resto,
        documentoDeCompraId: documentoId,
        lineaDeDocumentoId: lineaId,
        monto: deCentavosEnteros(montoCentavos),
      })
      .returning({ id: restosDescartados.id });
    return fila!.id;
  }

  async buscar(restoId: string): Promise<Resto | null> {
    const [fila] = await transaccionEnCurso().select().from(restosDescartados).where(eq(restosDescartados.id, restoId));
    if (!fila) return null;
    const { id, empresaId, causa, motivo, fecha, vigente, documentoDeNotaId, lineaDeNotaId } = fila;
    return {
      ...{ id, empresaId, causa, motivo, fecha, vigente, documentoDeNotaId, lineaDeNotaId },
      documentoId: fila.documentoDeCompraId,
      lineaId: fila.lineaDeDocumentoId,
      montoCentavos: aCentavosEnteros(fila.monto),
    };
  }

  async devolver(restoId: string, { usuarioId, ahora, fecha }: DevolucionDeDescarte): Promise<void> {
    await transaccionEnCurso()
      .update(restosDescartados)
      .set({ vigente: false, devueltoEn: ahora, devueltoPor: usuarioId, fechaDeDevolucion: fecha })
      .where(eq(restosDescartados.id, restoId));
  }

  async vigentesDelDocumento(documentoId: string): Promise<RestoDelDocumento[]> {
    const filas = await transaccionEnCurso()
      .select({
        documento: sql<string>`concat_ws('-', nullif(${documentos.serie}, ''), ${documentos.numero})`,
        numeroDeLinea: lineasDeDocumento.numero,
        monto: restosDescartados.monto,
      })
      .from(restosDescartados)
      .innerJoin(lineasDeDocumento, eq(lineasDeDocumento.id, restosDescartados.lineaDeDocumentoId))
      .innerJoin(documentos, eq(documentos.id, lineasDeDocumento.documentoId))
      .where(
        and(
          eq(restosDescartados.vigente, true),
          or(
            eq(restosDescartados.documentoDeCompraId, documentoId),
            eq(restosDescartados.documentoDeNotaId, documentoId),
          ),
        ),
      )
      .orderBy(asc(restosDescartados.creadoEn));
    return filas.map(({ monto, ...fila }) => ({ ...fila, montoCentavos: aCentavosEnteros(monto) }));
  }
}
