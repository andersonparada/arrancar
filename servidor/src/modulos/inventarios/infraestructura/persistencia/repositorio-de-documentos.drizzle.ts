import { and, eq, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AnulacionDeDocumento,
  CambioDeTraslado,
  DatosDeFel,
  DocumentoGuardado,
  RepositorioDeDocumentos,
} from '../../aplicacion/puertos/repositorio-de-documentos.js';
import type { ClaseDeDocumento } from '../../dominio/documento.js';
import { documentos } from './documentos.tablas.js';

type Fila = typeof documentos.$inferSelect;

function aDocumento(fila: Fila): DocumentoGuardado {
  return {
    id: fila.id,
    clase: fila.clase,
    numero: fila.numero,
    fecha: fila.fecha,
    bodegaId: fila.bodegaId,
    documentoDeCompraId: fila.documentoDeCompraId,
    documentoRelacionadoId: fila.documentoRelacionadoId,
    bodegaDeDestinoId: fila.bodegaDeDestinoId,
    estadoDeTraslado: fila.estadoDeTraslado,
    ajusteId: fila.ajusteId,
    moduloDeOrigen: fila.moduloDeOrigen,
    documentoDeOrigenId: fila.documentoDeOrigenId,
    proveedorId: fila.proveedorId,
    numeroDeVale: fila.numeroDeVale,
    ...datosDelHecho(fila),
  };
}

/** Para qué fue el documento: su causa o destino, su centro de costo, su soporte y su marca de factura con la FEL. */
function datosDelHecho(fila: Fila) {
  return {
    causa: fila.causa,
    destino: fila.destino,
    conceptoDeGastoId: fila.conceptoDeGastoId,
    localidadId: fila.localidadId,
    departamentoId: fila.departamentoId,
    activoFijoId: fila.activoFijoId,
    usoDeLaObra: fila.usoDeLaObra,
    entregadoA: fila.entregadoA,
    soporte: fila.soporte,
    observaciones: fila.observaciones,
    requiereFactura: fila.requiereFactura,
    serieFel: fila.serieFel,
    numeroFel: fila.numeroFel,
    autorizacionFel: fila.autorizacionFel,
    estado: fila.estado,
  };
}

/**
 * La tabla tiene seguridad por empresa y por bodega (RLS): `buscar` no encuentra los documentos de una bodega que el
 * usuario no ve, y ninguna consulta filtra por empresa.
 */
export class RepositorioDeDocumentosDrizzle implements RepositorioDeDocumentos {
  async agregar(documento: DocumentoGuardado): Promise<void> {
    await transaccionEnCurso()
      .insert(documentos)
      .values({ ...documento, empresaId: deLaTransaccion.empresa() });
  }

  async buscar(id: string): Promise<DocumentoGuardado | null> {
    const [fila] = await transaccionEnCurso().select().from(documentos).where(eq(documentos.id, id));
    return fila ? aDocumento(fila) : null;
  }

  async buscarSaldoInicialDeBodega(bodegaId: string): Promise<DocumentoGuardado | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(documentos)
      .where(
        and(eq(documentos.clase, 'saldo_inicial'), eq(documentos.bodegaId, bodegaId), eq(documentos.estado, 'vigente')),
      );
    return fila ? aDocumento(fila) : null;
  }

  async buscarPorOrigen({
    clase,
    modulo,
    documentoId,
  }: {
    clase: ClaseDeDocumento;
    modulo: string;
    documentoId: string;
  }): Promise<DocumentoGuardado | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(documentos)
      .where(
        and(
          eq(documentos.clase, clase),
          eq(documentos.moduloDeOrigen, modulo),
          eq(documentos.documentoDeOrigenId, documentoId),
          eq(documentos.estado, 'vigente'),
        ),
      );
    return fila ? aDocumento(fila) : null;
  }

  async bloquearSaldosInicialesDeBodegas(bodegaIds: readonly string[]): Promise<void> {
    for (const id of [...new Set(bodegaIds)].sort()) {
      await transaccionEnCurso().execute(
        sql`select pg_advisory_xact_lock(hashtextextended('inventarios.saldo_inicial:' || current_setting('app.empresa_id', true) || ':' || ${id}::text, 0))`,
      );
    }
  }

  /** `anulado_en` es la hora de la base (`clock_timestamp()`), la misma con que se ordenan `creado_en` y `congelado_en`. */
  async anular(id: string, { motivo, usuarioId }: AnulacionDeDocumento): Promise<void> {
    await transaccionEnCurso()
      .update(documentos)
      .set({ estado: 'anulado', anuladoEn: sql`clock_timestamp()`, anuladoPor: usuarioId, motivoDeAnulacion: motivo })
      .where(eq(documentos.id, id));
  }

  async cambiarTraslado(id: string, cambio: CambioDeTraslado): Promise<void> {
    await transaccionEnCurso().update(documentos).set(cambio).where(eq(documentos.id, id));
  }

  async ponerFel(id: string, fel: DatosDeFel): Promise<void> {
    await transaccionEnCurso().update(documentos).set(fel).where(eq(documentos.id, id));
  }
}
