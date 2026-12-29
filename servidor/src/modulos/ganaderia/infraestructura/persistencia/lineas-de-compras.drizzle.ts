import { and, desc, eq, gte, ilike, inArray, lte, notExists, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { recibosDeFactura } from '../../../libro-de-compras/infraestructura/persistencia/recibos-de-factura.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type {
  FiltroDeLineasDelLibro,
  LineaDelLibroParaLigarDto,
  LineaDelLibroSolicitada,
} from '../../aplicacion/dto/compra.dto.js';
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

  async disponibles(filtro: FiltroDeLineasDelLibro): Promise<LineaDelLibroParaLigarDto[]> {
    return transaccionEnCurso()
      .select(COLUMNAS_PARA_LIGAR)
      .from(lineasDeDocumento)
      .innerJoin(documentos, eq(documentos.id, lineasDeDocumento.documentoId))
      .where(condicionDeDisponibles(filtro))
      .orderBy(desc(documentos.fechaEmision), lineasDeDocumento.numero)
      .limit(100);
  }
}

const COLUMNAS_PARA_LIGAR = {
  lineaDeDocumentoId: lineasDeDocumento.id,
  documentoDeCompraId: documentos.id,
  numeroDeLinea: lineasDeDocumento.numero,
  descripcion: lineasDeDocumento.descripcion,
  total: lineasDeDocumento.total,
  proveedorId: documentos.proveedorId,
  proveedor: documentos.nombreEmisor,
  serie: documentos.serie,
  numeroDelDocumento: documentos.numero,
  fechaDeEmision: documentos.fechaEmision,
};

/** El documento es de un proveedor que es ese tercero (`documentos.proveedor_id` es el papel de proveedor, no el tercero). */
function delTercero(terceroId: string) {
  return inArray(
    documentos.proveedorId,
    transaccionEnCurso().select({ id: proveedores.id }).from(proveedores).where(eq(proveedores.terceroId, terceroId)),
  );
}

/** El nombre del emisor contiene lo escrito, tal cual: sin los comodines de `like`. */
const delNombre = (texto: string) => ilike(documentos.nombreEmisor, `%${texto.replace(/[\\%_]/g, '\\$&')}%`);

/** Documento vigente, línea sin compra y los filtros que el operador puso. */
function condicionDeDisponibles({ terceroId, texto, desde, hasta }: FiltroDeLineasDelLibro) {
  const sinCompra = transaccionEnCurso()
    .select({ uno: sql`1` })
    .from(lineasDeCompras)
    .where(eq(lineasDeCompras.lineaDeDocumentoId, lineasDeDocumento.id));
  return and(
    eq(documentos.estado, 'vigente'),
    // La factura de un recibo no es otra compra: se liga la línea del recibo.
    sql`not exists (select 1 from ${recibosDeFactura} where ${recibosDeFactura.facturaId} = ${documentos.id})`,
    notExists(sinCompra),
    terceroId ? delTercero(terceroId) : undefined,
    texto ? delNombre(texto) : undefined,
    desde ? gte(documentos.fechaEmision, desde) : undefined,
    hasta ? lte(documentos.fechaEmision, hasta) : undefined,
  );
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
