import { and, asc, desc, eq, inArray, ne, sql, type SQL } from 'drizzle-orm';
import type { PgUpdateSetSource } from 'drizzle-orm/pg-core';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AnulacionDeDocumento,
  DocumentoNuevo,
  FacturaAnterior,
  RepositorioDeDocumentos,
} from '../../aplicacion/puertos/puertos-de-documentos.js';
import type { ContrasenaDelCliente } from '../../dominio/contrasena-del-cliente.js';
import type { DocumentoPorCobrar } from '../../dominio/documento-por-cobrar.js';
import { columnasDeDocumento } from './columnas-de-documento.js';
import { mapeadorDeDocumentoPorCobrar } from './documento-por-cobrar.mapeador.js';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';

const TIPOS_DE_FACTURA_ANTERIOR = ['factura', 'factura_cambiaria'];

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioDeDocumentosDrizzle implements RepositorioDeDocumentos {
  async agregar(nuevo: DocumentoNuevo): Promise<DocumentoPorCobrar> {
    const valores = { ...mapeadorDeDocumentoPorCobrar.aFila(nuevo), empresaId: contextoEnCurso().empresaId };
    const [fila] = await transaccionEnCurso().insert(documentos).values(valores).returning();
    return mapeadorDeDocumentoPorCobrar.aDominio(fila!);
  }

  async buscarPorDocumentoDeLibro(documentoId: string, bloquear: boolean): Promise<DocumentoPorCobrar | null> {
    const consulta = transaccionEnCurso()
      .select()
      .from(documentos)
      .where(eq(documentos.documentoId, documentoId))
      .orderBy(desc(documentos.clase), desc(documentos.estado), asc(documentos.creadoEn))
      .limit(1);
    const [fila] = await (bloquear ? consulta.for('update') : consulta);
    return fila ? mapeadorDeDocumentoPorCobrar.aDominio(fila) : null;
  }

  async buscarTodosPorDocumentoDeLibro(documentoId: string): Promise<DocumentoPorCobrar[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(documentos)
      .where(eq(documentos.documentoId, documentoId))
      .orderBy(asc(documentos.creadoEn), asc(documentos.id))
      .for('update');
    return filas.map((fila) => mapeadorDeDocumentoPorCobrar.aDominio(fila));
  }

  buscarPorId(id: string, bloquear: boolean): Promise<DocumentoPorCobrar | null> {
    return this.buscarDonde(eq(documentos.id, id), bloquear);
  }

  async buscarVarios(ids: readonly string[]): Promise<DocumentoPorCobrar[]> {
    if (ids.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select(columnasDeDocumento)
      .from(documentos)
      .where(inArray(documentos.id, [...ids]))
      .orderBy(asc(documentos.id))
      .for('update');
    return filas.map((fila) => mapeadorDeDocumentoPorCobrar.aDominio(fila));
  }

  async buscarSaldoInicialDeLaFactura({
    clienteId,
    serie,
    numero,
  }: FacturaAnterior): Promise<DocumentoPorCobrar | null> {
    return this.buscarDonde(
      and(
        eq(documentos.origen, 'saldo_inicial'),
        eq(documentos.clienteId, clienteId),
        inArray(documentos.tipo, TIPOS_DE_FACTURA_ANTERIOR),
        ne(documentos.estado, 'anulado'),
        sql`coalesce(${documentos.serie}, '') = ${serie ?? ''}`,
        eq(documentos.numero, numero),
      ),
      true,
    );
  }

  async renumerarDelLibro(documentoId: string, { serie, numero }: { serie: string; numero: string }): Promise<void> {
    await this.cambiar(eq(documentos.documentoId, documentoId), { serie, numero });
  }

  async cambiarVencimiento(id: string, vencimiento: string): Promise<void> {
    await this.cambiar(inArray(documentos.id, [id]), { vencimiento });
  }

  async guardarContrasena(ids: readonly string[], contrasena: ContrasenaDelCliente): Promise<void> {
    await this.cambiar(inArray(documentos.id, [...ids]), {
      contrasenaDelCliente: contrasena.numero,
      fechaDeContrasena: contrasena.fecha,
      fechaProbableDePago: contrasena.fechaProbableDePago,
    });
  }

  async anular(id: string, { anuladoPor, motivo }: AnulacionDeDocumento): Promise<void> {
    await this.cambiar(eq(documentos.id, id), {
      estado: 'anulado',
      anuladoEn: sql`now()`,
      anuladoPor,
      motivoDeAnulacion: motivo,
    });
  }

  private async buscarDonde(condicion: SQL | undefined, bloquear: boolean): Promise<DocumentoPorCobrar | null> {
    const consulta = transaccionEnCurso().select(columnasDeDocumento).from(documentos).where(condicion);
    const [fila] = await (bloquear ? consulta.for('update') : consulta);
    return fila ? mapeadorDeDocumentoPorCobrar.aDominio(fila) : null;
  }

  private async cambiar(condicion: SQL, cambios: PgUpdateSetSource<typeof documentos>): Promise<void> {
    await transaccionEnCurso()
      .update(documentos)
      .set({ ...cambios, actualizadoEn: new Date() })
      .where(condicion);
  }
}
