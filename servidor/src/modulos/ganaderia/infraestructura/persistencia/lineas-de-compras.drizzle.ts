import { and, eq, inArray, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { LineaDelLibroSolicitada } from '../../aplicacion/dto/compra.dto.js';
import type {
  CompraLigadaAlDocumento,
  ComprasLigadasAlLibro,
  LineasDeCompras,
  MarcadorDeDocumentosAnulados,
} from '../../aplicacion/puertos/lineas-de-compras.js';
import { lineasDeCompras } from './compras.tablas.js';

/** Las líneas del Libro de compras que alimentan cada compra (la llave compuesta exige que la línea sea del documento dado). */
export class LineasDeComprasDrizzle implements LineasDeCompras {
  async cuantasExisten(lineas: LineaDelLibroSolicitada[]): Promise<number> {
    const ids = [...new Set(lineas.map((l) => l.lineaDeDocumentoId))];
    const filas = await transaccionEnCurso()
      .select({ id: lineasDeDocumento.id, documentoId: lineasDeDocumento.documentoId })
      .from(lineasDeDocumento)
      .where(inArray(lineasDeDocumento.id, ids));
    const validas = new Set(
      lineas
        .filter((l) => filas.some((f) => f.id === l.lineaDeDocumentoId && f.documentoId === l.documentoDeCompraId))
        .map((l) => l.lineaDeDocumentoId),
    );
    return validas.size;
  }

  async cuantasDeDocumentosAnulados(lineas: LineaDelLibroSolicitada[]): Promise<number> {
    const ids = [...new Set(lineas.map((l) => l.lineaDeDocumentoId))];
    const filas = await transaccionEnCurso()
      .select({ id: lineasDeDocumento.id })
      .from(lineasDeDocumento)
      .innerJoin(documentos, eq(documentos.id, lineasDeDocumento.documentoId))
      .where(and(inArray(lineasDeDocumento.id, ids), eq(documentos.estado, 'anulado')));
    return filas.length;
  }

  async yaLigadas(lineas: LineaDelLibroSolicitada[]): Promise<string[]> {
    const ids = lineas.map((l) => l.lineaDeDocumentoId);
    const filas = await transaccionEnCurso()
      .select({ id: lineasDeCompras.lineaDeDocumentoId })
      .from(lineasDeCompras)
      .where(inArray(lineasDeCompras.lineaDeDocumentoId, ids));
    return filas.map((f) => f.id);
  }

  async agregar(compraId: string, lineas: LineaDelLibroSolicitada[]): Promise<void> {
    const empresaId = deLaTransaccion.empresa();
    await transaccionEnCurso()
      .insert(lineasDeCompras)
      .values(lineas.map((l) => ({ ...l, compraId, empresaId })));
  }

  async quitar(compraId: string, lineaId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .delete(lineasDeCompras)
      .where(and(eq(lineasDeCompras.compraId, compraId), eq(lineasDeCompras.id, lineaId)))
      .returning({ id: lineasDeCompras.id });
    return filas.length > 0;
  }

  async quitarTodas(compraId: string): Promise<void> {
    await transaccionEnCurso().delete(lineasDeCompras).where(eq(lineasDeCompras.compraId, compraId));
  }
}

/** Pregunta por la función `security definer`: quien anula el documento del libro puede no tener la finca de la compra. */
export class ComprasLigadasAlLibroDrizzle implements ComprasLigadasAlLibro {
  async delDocumento(documentoId: string): Promise<CompraLigadaAlDocumento | null> {
    const { rows } = await transaccionEnCurso().execute<{ compra_id: string; numero: number; anio_de_numero: number }>(
      sql`select * from ganaderia.compra_vigente_del_documento(${documentoId}::uuid)`,
    );
    const [fila] = rows;
    return fila ? { compraId: fila.compra_id, numero: fila.numero, anioDeNumero: fila.anio_de_numero } : null;
  }
}

/** Marca «documento anulado» en las ventas ligadas por la función `security definer` (solo toca esas columnas). */
export class MarcadorDeDocumentosAnuladosDrizzle implements MarcadorDeDocumentosAnulados {
  async marcar(modulo: string, documentoId: string): Promise<string[]> {
    const { rows } = await transaccionEnCurso().execute<{ marcar_documento_de_venta_anulado: string }>(
      sql`select * from ganaderia.marcar_documento_de_venta_anulado(${modulo}::text, ${documentoId}::uuid)`,
    );
    return rows.map((f) => f.marcar_documento_de_venta_anulado);
  }
}
