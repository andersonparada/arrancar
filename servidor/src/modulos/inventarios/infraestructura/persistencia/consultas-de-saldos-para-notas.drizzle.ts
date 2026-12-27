import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos as documentosDelLibro } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import type {
  ConsultasDeSaldosParaNotas,
  FleteRepartido,
  RenglonDeSaldoParaNota,
} from '../../aplicacion/puertos/consultas-de-saldos-para-notas.js';
import { aCentavosEnteros, aDiezmilesimas } from '../../dominio/decimales.js';
import { articulos } from './articulos.tablas.js';
import { bodegas } from './bodegas.tablas.js';
import { etiquetasDe } from './consultas-de-recepciones.drizzle.js';
import { documentos } from './documentos.tablas.js';
import { fletesDeLaFacturaSql, type FilaDeFlete } from './fletes-de-la-factura.consulta.js';
import { lotes } from './lotes.tablas.js';
import { movimientos } from './movimientos.tablas.js';
import { repartosDeCosto } from './repartos-de-costo.tablas.js';
import { unidades } from './unidades.tablas.js';

const columnasDeSaldo = {
  movimientoId: movimientos.id,
  articuloId: movimientos.articuloId,
  articuloNombre: articulos.nombre,
  articuloCodigo: articulos.codigo,
  unidadBaseNombre: unidades.nombre,
  bodegaId: movimientos.bodegaId,
  bodegaNombre: bodegas.nombre,
  loteId: movimientos.loteId,
  loteCodigo: lotes.codigo,
  documentoId: movimientos.documentoId,
  fecha: movimientos.fecha,
  cantidad: movimientos.cantidad,
  costoTotal: movimientos.costoTotal,
  devuelta: sql<string>`(select coalesce(-sum(devolucion.cantidad), 0) from ${movimientos} as devolucion
    where devolucion.movimiento_de_origen_id = ${movimientos.id} and devolucion.vigente and devolucion.tipo = 'salida')`,
};

const vigenteDeSaldo = and(
  eq(movimientos.vigente, true),
  eq(movimientos.tipo, 'entrada'),
  eq(documentos.clase, 'saldo_inicial'),
);

/** El documento se lee unido al movimiento: así se aplica su alcance por bodega. */
const filasDeSaldo = (ids?: readonly string[]) =>
  transaccionEnCurso()
    .select(columnasDeSaldo)
    .from(movimientos)
    .innerJoin(documentos, eq(documentos.id, movimientos.documentoId))
    .innerJoin(articulos, eq(articulos.id, movimientos.articuloId))
    .innerJoin(unidades, eq(unidades.id, articulos.unidadBaseId))
    .innerJoin(bodegas, eq(bodegas.id, movimientos.bodegaId))
    .leftJoin(lotes, eq(lotes.id, movimientos.loteId))
    .where(ids ? and(vigenteDeSaldo, inArray(movimientos.id, [...ids])) : vigenteDeSaldo)
    .orderBy(asc(articulos.nombre), asc(bodegas.nombre), asc(movimientos.fecha), asc(movimientos.secuencia));

function agrupar(filas: readonly FilaDeFlete[]): FleteRepartido[] {
  const fletes = new Map<string, FleteRepartido>();
  for (const fila of filas) {
    const flete = fletes.get(fila.linea_id) ?? { lineaId: fila.linea_id, entradas: [] };
    flete.entradas.push({
      movimientoId: fila.movimiento_id,
      articuloId: fila.articulo_id,
      fecha: fila.fecha,
      repartidoCentavos: aCentavosEnteros(fila.repartido),
      rebajadoCentavos: aCentavosEnteros(fila.rebajado),
    });
    fletes.set(fila.linea_id, flete);
  }
  return [...fletes.values()];
}

export class ConsultasDeSaldosParaNotasDrizzle implements ConsultasDeSaldosParaNotas {
  async renglones(ids?: readonly string[]): Promise<RenglonDeSaldoParaNota[]> {
    if (ids?.length === 0) return [];
    const filas = await filasDeSaldo(ids);
    return filas.map(({ cantidad, costoTotal, devuelta, bodegaId, ...fila }) => ({
      ...fila,
      deSaldoInicial: true,
      documentoDeCompraId: null,
      bodegaId: bodegaId!,
      costoCentavos: aCentavosEnteros(costoTotal),
      cantidad: aDiezmilesimas(cantidad),
      devuelta: aDiezmilesimas(devuelta),
    }));
  }

  async fletesDeLaFactura(documentoDeCompraId: string): Promise<FleteRepartido[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeFlete>(fletesDeLaFacturaSql(documentoDeCompraId));
    return agrupar(rows);
  }

  async documentosQueCitan(movimientoId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ clase: documentos.clase, numero: documentos.numero })
      .from(movimientos)
      .leftJoin(documentos, eq(documentos.id, movimientos.documentoId))
      .where(and(eq(movimientos.movimientoDeOrigenId, movimientoId), eq(movimientos.vigente, true)));
    return etiquetasDe(filas);
  }

  async notasAplicadasAlSaldo(facturaId: string): Promise<string[]> {
    const origen = alias(movimientos, 'origen');
    // Las dos tablas se llaman `documentos`: la del libro va con alias.
    const nota = alias(documentosDelLibro, 'nota_del_libro');
    const filas = await transaccionEnCurso()
      .selectDistinct({ clase: documentos.clase, numero: documentos.numero })
      .from(movimientos)
      .innerJoin(origen, eq(origen.id, movimientos.movimientoDeOrigenId))
      .innerJoin(nota, eq(nota.id, movimientos.documentoDeCompraId))
      .leftJoin(documentos, eq(documentos.id, movimientos.documentoId))
      .where(
        and(
          eq(nota.documentoAfectadoId, facturaId),
          sql`${origen.fechaDeCapa} is not null`,
          eq(movimientos.vigente, true),
        ),
      );
    return etiquetasDe(filas);
  }

  async rebajasDelCostoAdicional(documentoId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ clase: documentos.clase, numero: documentos.numero })
      .from(repartosDeCosto)
      .innerJoin(
        movimientos,
        and(
          eq(movimientos.documentoId, repartosDeCosto.documentoId),
          eq(movimientos.movimientoDeOrigenId, repartosDeCosto.movimientoDeEntradaId),
          eq(movimientos.vigente, true),
        ),
      )
      .leftJoin(documentos, eq(documentos.id, repartosDeCosto.documentoId))
      .where(
        sql`${repartosDeCosto.lineaRebajadaId} in (select del_costo.linea_de_documento_de_compra_id
          from ${movimientos} as del_costo where del_costo.documento_id = ${documentoId})`,
      );
    return etiquetasDe(filas);
  }
}
