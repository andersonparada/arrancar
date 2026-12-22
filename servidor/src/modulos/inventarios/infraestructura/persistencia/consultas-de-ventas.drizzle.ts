import { and, eq, inArray, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDeVentas } from '../../aplicacion/puertos/consultas-de-ventas.js';
import { aDiezmilesimas } from '../../dominio/decimales.js';
import { NOMBRE_DE_CLASE } from '../../dominio/documento.js';
import type { SalidaDevolvible } from '../../dominio/devolucion-de-venta.js';
import { documentos } from './documentos.tablas.js';
import { movimientos } from './movimientos.tablas.js';

/** Lo que ya se le devolvió a la salida: Σ de las entradas vigentes que la citan. */
const devueltaSql = sql<string>`(select coalesce(sum(devolucion.cantidad), 0) from ${movimientos} as devolucion
  where devolucion.movimiento_de_origen_id = ${movimientos.id} and devolucion.vigente and devolucion.tipo = 'entrada')`;

const columnasDeSalida = {
  movimientoId: movimientos.id,
  articuloId: movimientos.articuloId,
  bodegaId: movimientos.bodegaId,
  loteId: movimientos.loteId,
  documentoId: movimientos.documentoId,
  fecha: movimientos.fecha,
  tipoDeInventario: movimientos.tipoDeInventario,
  cantidad: movimientos.cantidad,
  devuelta: devueltaSql,
};

/** Las salidas de venta del kardex y las devoluciones que las citan, siempre unidas a su documento (RLS por bodega). */
export class ConsultasDeVentasDrizzle implements ConsultasDeVentas {
  async salidasDevolvibles(movimientoIds: readonly string[]): Promise<SalidaDevolvible[]> {
    if (movimientoIds.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select(columnasDeSalida)
      .from(movimientos)
      .innerJoin(documentos, eq(documentos.id, movimientos.documentoId))
      .where(
        and(
          inArray(movimientos.id, [...movimientoIds]),
          eq(movimientos.vigente, true),
          eq(movimientos.tipo, 'salida'),
          eq(documentos.clase, 'salida_por_venta'),
        ),
      );
    return filas.map(({ cantidad, devuelta, bodegaId, ...fila }) => ({
      ...fila,
      bodegaId: bodegaId!,
      cantidad: -aDiezmilesimas(cantidad),
      devuelta: aDiezmilesimas(devuelta),
    }));
  }

  async devolucionesVigentesDe(documentoId: string): Promise<string[]> {
    const origen = alias(movimientos, 'origen');
    const filas = await transaccionEnCurso()
      .selectDistinct({ clase: documentos.clase, numero: documentos.numero })
      .from(movimientos)
      .innerJoin(origen, eq(origen.id, movimientos.movimientoDeOrigenId))
      .innerJoin(documentos, eq(documentos.id, movimientos.documentoId))
      .where(
        and(
          eq(origen.documentoId, documentoId),
          eq(movimientos.vigente, true),
          eq(documentos.clase, 'devolucion_de_venta'),
        ),
      );
    return filas.map((fila) => `${NOMBRE_DE_CLASE[fila.clase]} ${fila.numero}`);
  }
}
