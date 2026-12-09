import { and, asc, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultasDeProduccion,
  EntradaDeProduccionDeOrigen,
} from '../../aplicacion/puertos/consultas-de-produccion.js';
import { aCentavosEnteros, aDiezmilesimas } from '../../dominio/decimales.js';
import { documentos } from './documentos.tablas.js';
import { movimientos } from './movimientos.tablas.js';

const columnas = {
  movimientoId: movimientos.id,
  articuloId: movimientos.articuloId,
  fecha: movimientos.fecha,
  cantidad: movimientos.cantidad,
  costoTotal: movimientos.costoTotal,
  documentoId: documentos.id,
  moduloDeOrigen: documentos.moduloDeOrigen,
  documentoDeOrigenId: documentos.documentoDeOrigenId,
};

/** Las entradas de producción, leídas con la RLS de la transacción (bodegas del operador). */
export class ConsultasDeProduccionDrizzle implements ConsultasDeProduccion {
  async entradasDeProduccion(documentoIds: readonly string[]): Promise<EntradaDeProduccionDeOrigen[]> {
    if (documentoIds.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select(columnas)
      .from(movimientos)
      .innerJoin(documentos, eq(documentos.id, movimientos.documentoId))
      .where(
        and(
          inArray(documentos.id, [...documentoIds]),
          eq(documentos.clase, 'entrada_de_produccion'),
          eq(movimientos.vigente, true),
          eq(movimientos.tipo, 'entrada'),
        ),
      )
      .orderBy(asc(movimientos.fecha), asc(movimientos.secuencia));
    return filas.map((fila) => ({
      ...fila,
      moduloDeOrigen: fila.moduloDeOrigen!,
      documentoDeOrigenId: fila.documentoDeOrigenId!,
      cantidad: aDiezmilesimas(fila.cantidad),
      costoTotal: aCentavosEnteros(fila.costoTotal),
    }));
  }
}
