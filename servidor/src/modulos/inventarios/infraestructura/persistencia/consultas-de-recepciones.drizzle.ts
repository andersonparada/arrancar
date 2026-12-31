import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { ConsultasDeRecepciones } from '../../aplicacion/puertos/consultas-de-recepciones.js';
import type { EntradaPesable } from '../../dominio/costo-adicional.js';
import { aCentavosEnteros, aDiezmilesimas } from '../../dominio/decimales.js';
import type { EntradaDevolvible } from '../../dominio/devolucion.js';
import { NOMBRE_DE_CLASE } from '../../dominio/documento.js';
import type { EntradaParaRepartir } from '../../dominio/rebaja.js';
import { articulos } from './articulos.tablas.js';
import { documentos } from './documentos.tablas.js';
import {
  entradasLigadasA,
  ligadasDevolvibles,
  ligadasParaRepartir,
  ligadoPorMovimiento,
} from './ligadas-de-la-factura.consulta.js';
import { movimientos } from './movimientos.tablas.js';

/** Lo que ya se le devolvió a la entrada: Σ de las salidas vigentes que la citan, en positivo. */
const devueltaSql = sql<string>`(select coalesce(-sum(devolucion.cantidad), 0) from ${movimientos} as devolucion
  where devolucion.movimiento_de_origen_id = ${movimientos.id} and devolucion.vigente and devolucion.tipo = 'salida')`;

const etiqueta = (clase: keyof typeof NOMBRE_DE_CLASE | null, numero: number | null): string =>
  clase && numero ? `${NOMBRE_DE_CLASE[clase]} ${numero}` : 'un documento de una bodega que no ve';

/** Los números de los documentos de una lista de movimientos, sin repetir; los de bodegas ajenas salen sin número. */
export function etiquetasDe(
  filas: ReadonlyArray<{ clase: keyof typeof NOMBRE_DE_CLASE | null; numero: number | null }>,
) {
  return [...new Set(filas.map((fila) => etiqueta(fila.clase, fila.numero)))];
}

const columnasDeEntrada = {
  movimientoId: movimientos.id,
  articuloId: movimientos.articuloId,
  bodegaId: movimientos.bodegaId,
  loteId: movimientos.loteId,
  documentoId: movimientos.documentoId,
  documentoDeCompraId: movimientos.documentoDeCompraId,
  lineaDeCompraId: movimientos.lineaDeDocumentoDeCompraId,
  fecha: movimientos.fecha,
  cantidad: movimientos.cantidad,
  costoTotal: movimientos.costoTotal,
  devuelta: devueltaSql,
  clase: documentos.clase,
};

/** A qué entradas se les devuelve mercadería: las recepciones y el saldo inicial (lo ligado, aparte). */
const RECIBEN = ['recepcion_de_compra', 'saldo_inicial'] as const;

/** A cuáles se les reparte un costo adicional: también lo que llegó antes de la factura. */
const RECIBEN_COSTOS = [...RECIBEN, 'entrada_por_facturar'] as const;

const columnasConPeso = {
  movimientoId: movimientos.id,
  articuloId: movimientos.articuloId,
  articuloNombre: articulos.nombre,
  pesoKg: articulos.pesoKgPorUnidadBase,
  fecha: movimientos.fecha,
  cantidad: movimientos.cantidad,
  costoTotal: movimientos.costoTotal,
  clase: documentos.clase,
};

/** Las entradas de las recepciones y los documentos que dependen de ellas, para devoluciones, rebajas y avisos del libro. */
const paraRepartir = <T extends { cantidad: string; costoTotal: string }>(fila: T) => ({
  ...fila,
  cantidad: aDiezmilesimas(fila.cantidad),
  costoTotal: aCentavosEnteros(fila.costoTotal),
});

export class ConsultasDeRecepcionesDrizzle implements ConsultasDeRecepciones {
  async entradasDevolvibles(movimientoIds: readonly string[], facturaId?: string | null): Promise<EntradaDevolvible[]> {
    if (movimientoIds.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select(columnasDeEntrada)
      .from(movimientos)
      .innerJoin(documentos, eq(documentos.id, movimientos.documentoId))
      .where(
        and(
          inArray(movimientos.id, [...movimientoIds]),
          eq(movimientos.vigente, true),
          eq(movimientos.tipo, 'entrada'),
          inArray(documentos.clase, [...RECIBEN]),
        ),
      );
    const ligadas = facturaId ? await ligadasDevolvibles(facturaId, movimientoIds) : [];
    const recibidas = filas.map(({ cantidad, costoTotal, devuelta, bodegaId, clase, ...fila }) => ({
      ...fila,
      deSaldoInicial: clase === 'saldo_inicial',
      costoCentavos: aCentavosEnteros(costoTotal),
      bodegaId: bodegaId!,
      cantidad: aDiezmilesimas(cantidad),
      devuelta: aDiezmilesimas(devuelta),
    }));
    return [...recibidas, ...ligadas];
  }

  async entradasDeRecepciones(movimientoIds: readonly string[]): Promise<EntradaPesable[]> {
    if (movimientoIds.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select(columnasConPeso)
      .from(movimientos)
      .innerJoin(documentos, eq(documentos.id, movimientos.documentoId))
      .innerJoin(articulos, eq(articulos.id, movimientos.articuloId))
      .where(
        and(
          inArray(movimientos.id, [...movimientoIds]),
          eq(movimientos.vigente, true),
          eq(movimientos.tipo, 'entrada'),
          inArray(documentos.clase, [...RECIBEN_COSTOS]),
        ),
      );
    return filas.map(({ pesoKg, clase, ...fila }) => ({
      ...fila,
      deSaldoInicial: clase === 'saldo_inicial',
      cantidad: aDiezmilesimas(fila.cantidad),
      costoTotal: aCentavosEnteros(fila.costoTotal),
      pesoKgPorUnidadBase: pesoKg === null ? null : aDiezmilesimas(pesoKg),
    }));
  }

  /** Lee los movimientos sin pasar por los documentos: una rebaja no tiene bodega y reparte entre todas las entradas. */
  async entradasDeLaFactura(documentoDeCompraId: string): Promise<EntradaParaRepartir[]> {
    const filas = await transaccionEnCurso()
      .select({
        movimientoId: movimientos.id,
        articuloId: movimientos.articuloId,
        fecha: movimientos.fecha,
        cantidad: movimientos.cantidad,
        costoTotal: movimientos.costoTotal,
        lineaDeCompraId: movimientos.lineaDeDocumentoDeCompraId,
      })
      .from(movimientos)
      .where(
        and(
          eq(movimientos.documentoDeCompraId, documentoDeCompraId),
          eq(movimientos.vigente, true),
          eq(movimientos.tipo, 'entrada'),
        ),
      )
      .orderBy(asc(movimientos.fecha), asc(movimientos.secuencia));
    return [...filas.map(paraRepartir), ...(await ligadasParaRepartir(documentoDeCompraId))];
  }

  async lineasMarcadas(documentoDeCompraId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ id: lineasDeDocumento.id })
      .from(lineasDeDocumento)
      .where(and(eq(lineasDeDocumento.documentoId, documentoDeCompraId), eq(lineasDeDocumento.esInventario, true)));
    return filas.map((fila) => fila.id);
  }

  async documentosQueDependenDe(documentoId: string): Promise<string[]> {
    const origen = alias(movimientos, 'origen');
    const filas = await transaccionEnCurso()
      .selectDistinct({ clase: documentos.clase, numero: documentos.numero })
      .from(movimientos)
      .innerJoin(origen, eq(origen.id, movimientos.movimientoDeOrigenId))
      .leftJoin(documentos, eq(documentos.id, movimientos.documentoId))
      .where(and(eq(origen.documentoId, documentoId), eq(movimientos.vigente, true)));
    return etiquetasDe(filas);
  }

  ligadoDeLaFactura(documentoDeCompraId: string) {
    return ligadoPorMovimiento(documentoDeCompraId);
  }

  async documentosDeLaCompra(documentoDeCompraId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ clase: documentos.clase, numero: documentos.numero })
      .from(movimientos)
      .leftJoin(documentos, eq(documentos.id, movimientos.documentoId))
      .where(and(eq(movimientos.documentoDeCompraId, documentoDeCompraId), eq(movimientos.vigente, true)));
    return etiquetasDe([...filas, ...(await entradasLigadasA(documentoDeCompraId))]);
  }
}
