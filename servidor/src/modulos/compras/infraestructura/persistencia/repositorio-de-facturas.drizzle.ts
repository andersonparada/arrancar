import { and, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { movimientos } from '../../../inventarios/infraestructura/persistencia/movimientos.tablas.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import type { EnvioConAvisos, FilaDeLiga, Ligado, RepositorioDeFacturas } from '../../aplicacion/puertos/facturas.js';
import { aCentavos } from '../../dominio/liga-con-factura.js';
import { cifrasParaCotejar } from './cifras-para-cotejar.consulta.js';
import { directoPorLigar } from './directo-por-ligar.consulta.js';
import { documentosDeCompra } from './documentos-de-compra.consulta.js';
import { apagarExcepcionesDe, esPropiaDe, excepcionesDe, guardarExcepcion } from './excepciones.consulta.js';
import { facturasDeLaOrden } from './facturas-de-la-orden.consulta.js';
import { aFila, aLiga } from './filas-de-liga.js';
import { facturasDeOrdenes } from './facturas.tablas.js';
import { anotarLigaDeBodega, ligasPorLigarEnBodega } from './por-ligar-en-bodega.consulta.js';
import { recepciones } from './recepciones.tablas.js';

const arreglo = (ids: readonly string[]) => `{${ids.join(',')}}`;

/** Las ligas vigentes de documentos vigentes: con Compras apagado pudo anularse una sin soltar la suya (H5). */
const vigentes = () =>
  transaccionEnCurso()
    .selectDistinct({ documentoId: facturasDeOrdenes.documentoDeCompraId, lineaId: facturasDeOrdenes.lineaDeOrdenId })
    .from(facturasDeOrdenes)
    .innerJoin(documentos, eq(documentos.id, facturasDeOrdenes.documentoDeCompraId))
    .$dynamic();

const VIGENTE = and(eq(facturasDeOrdenes.vigente, true), eq(documentos.estado, 'vigente'))!;

/** Las tablas tienen seguridad por empresa y siguen a la orden; lo que cruza localidades va por funciones. */
export class RepositorioDeFacturasDrizzle implements RepositorioDeFacturas {
  cifras = cifrasParaCotejar;
  facturasDeLaOrden = facturasDeLaOrden;
  excepciones = excepcionesDe;
  directoPorLigar = directoPorLigar;
  aceptar = guardarExcepcion;
  apagarExcepciones = apagarExcepcionesDe;
  esPropia = esPropiaDe;
  ligasPorLigarEnBodega = ligasPorLigarEnBodega;
  anotarLigaDeBodega = anotarLigaDeBodega;

  async porClave(clave: string) {
    await transaccionEnCurso().execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${`compras.liga:${clave}`}, 0))`,
    );
    const [fila] = await transaccionEnCurso()
      .select({
        ligaId: facturasDeOrdenes.ligaId,
        hashDelContenido: facturasDeOrdenes.hashDelContenido,
        avisos: facturasDeOrdenes.avisos,
      })
      .from(facturasDeOrdenes)
      .where(eq(facturasDeOrdenes.claveDeIdempotencia, clave))
      .limit(1);
    return fila ? { ...fila, claveDeIdempotencia: clave } : null;
  }

  async documento(documentoId: string) {
    return (await documentosDeCompra(eq(documentos.id, documentoId)))[0] ?? null;
  }

  delProveedor(proveedorId: string, saltar: number) {
    const condicion = and(eq(documentos.proveedorId, proveedorId), eq(documentos.estado, 'vigente'))!;
    return documentosDeCompra(condicion, { saltar });
  }

  async bloquearDocumentos(documentoIds: readonly string[]): Promise<void> {
    if (documentoIds.length === 0) return;
    await transaccionEnCurso()
      .select({ id: documentos.id })
      .from(documentos)
      .where(inArray(documentos.id, [...documentoIds]))
      // Primero las notas y después sus facturas, como al anular en el Libro de compras: al revés se traban en cruz.
      .orderBy(isNull(documentos.documentoAfectadoId), documentos.id)
      .for('update');
  }

  async ligado(lineaIds: readonly string[]): Promise<Map<string, Ligado>> {
    if (lineaIds.length === 0) return new Map();
    const { rows } = await transaccionEnCurso().execute<Record<string, string>>(
      sql`select linea_id, total::text, costo::text, total_en_moneda::text
        from compras.ligado_de_lineas_de_compra(${arreglo(lineaIds)}::uuid[])`,
    );
    return new Map(
      rows.map((f) => [
        f.linea_id!,
        { total: aCentavos(f.total!), costo: aCentavos(f.costo!), totalEnMoneda: aCentavos(f.total_en_moneda!) },
      ]),
    );
  }

  async agregar(filas: readonly FilaDeLiga[], envio: EnvioConAvisos): Promise<void> {
    // De una en una: el disparador de la base suma lo ya guardado.
    for (const fila of filas) await transaccionEnCurso().insert(facturasDeOrdenes).values(aFila(fila, envio));
  }

  async deLaLiga(ligaId: string): Promise<FilaDeLiga[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(facturasDeOrdenes)
      .where(eq(facturasDeOrdenes.ligaId, ligaId));
    return filas.map(aLiga);
  }

  async partesVigentesDeLaLiga(ligaId: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ n: number }>(
      sql`select compras.partes_vigentes_de_la_liga(${ligaId}) as n`,
    );
    return rows[0]!.n;
  }

  async soltarLiga(ligaId: string, { usuarioId, en, motivo }: Parameters<RepositorioDeFacturas['soltarLiga']>[1]) {
    await transaccionEnCurso()
      .update(facturasDeOrdenes)
      .set({ vigente: false, soltadaPor: usuarioId, soltadaEn: en, motivoDeSoltar: motivo })
      .where(and(eq(facturasDeOrdenes.ligaId, ligaId), eq(facturasDeOrdenes.vigente, true)));
  }

  async lineasDeLaFactura(documentoId: string): Promise<Set<string>> {
    const filas = await vigentes().where(and(VIGENTE, eq(facturasDeOrdenes.documentoDeCompraId, documentoId)));
    return new Set(filas.map((f) => f.lineaId));
  }

  async hayNotasLigadas(documentoId: string, lineaDeOrdenIds: readonly string[]): Promise<boolean> {
    const filas = await vigentes().where(
      and(
        VIGENTE,
        eq(documentos.documentoAfectadoId, documentoId),
        ne(documentos.id, documentoId),
        inArray(facturasDeOrdenes.lineaDeOrdenId, [...lineaDeOrdenIds]),
      ),
    );
    return filas.length > 0;
  }

  async documentosDeLaOrden(ordenId: string): Promise<string[]> {
    const filas = await vigentes().where(and(VIGENTE, eq(facturasDeOrdenes.ordenId, ordenId)));
    return [...new Set(filas.map((f) => f.documentoId))].sort();
  }

  async entradasDeRecibos(lineaDeOrdenIds: readonly string[]) {
    if (lineaDeOrdenIds.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select({ lineaDeOrdenId: movimientos.lineaDeOrigenId, movimientoId: movimientos.id })
      .from(recepciones)
      .innerJoin(movimientos, eq(movimientos.documentoId, recepciones.documentoDeInventarioId))
      .where(
        and(
          eq(recepciones.estado, 'vigente'),
          eq(movimientos.vigente, true),
          eq(movimientos.tipo, 'entrada'),
          inArray(movimientos.lineaDeOrigenId, [...lineaDeOrdenIds]),
        ),
      );
    return filas.map((f) => ({ movimientoId: f.movimientoId, lineaDeOrdenId: f.lineaDeOrdenId! }));
  }

  async soltarDelDocumento(documentoId: string, motivo: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ n: number }>(
      sql`select compras.soltar_ligas_del_documento(${documentoId}, ${motivo}) as n`,
    );
    return rows[0]!.n;
  }

  async ligasDelDocumento(documentoId: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ n: number }>(
      sql`select compras.ligas_del_documento(${documentoId}) as n`,
    );
    return rows[0]!.n;
  }
}
