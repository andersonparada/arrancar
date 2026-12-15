import { and, eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDeObra } from '../../aplicacion/puertos/consultas-de-obra.js';
import { aDiezmilesimas } from '../../dominio/decimales.js';
import type { SalidaDeObra } from '../../dominio/devolucion-de-obra.js';
import { NOMBRE_DE_CLASE } from '../../dominio/documento.js';
import { documentos } from './documentos.tablas.js';
import { movimientos } from './movimientos.tablas.js';

/** Lo ya devuelto a la salida: Σ de las entradas vigentes que la citan. */
const devueltaSql = sql<string>`(select coalesce(sum(devolucion.cantidad), 0) from ${movimientos} as devolucion
  where devolucion.movimiento_de_origen_id = ${movimientos.id} and devolucion.vigente and devolucion.tipo = 'entrada')`;

const columnas = {
  movimientoId: movimientos.id,
  articuloId: movimientos.articuloId,
  bodegaId: movimientos.bodegaId,
  loteId: movimientos.loteId,
  documentoId: movimientos.documentoId,
  fecha: movimientos.fecha,
  cantidad: movimientos.cantidad,
  activoFijoId: documentos.activoFijoId,
  usoDeLaObra: documentos.usoDeLaObra,
  devuelta: devueltaSql,
};

export class ConsultasDeObraDrizzle implements ConsultasDeObra {
  async salidasDeObra(movimientoIds: readonly string[]): Promise<SalidaDeObra[]> {
    if (movimientoIds.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select(columnas)
      .from(movimientos)
      .innerJoin(documentos, eq(documentos.id, movimientos.documentoId))
      .where(
        and(
          inArray(movimientos.id, [...movimientoIds]),
          eq(movimientos.vigente, true),
          eq(movimientos.tipo, 'salida'),
          eq(documentos.clase, 'salida_por_consumo'),
          eq(documentos.destino, 'obra_de_activo_fijo'),
        ),
      );
    return filas.map(({ cantidad, devuelta, bodegaId, activoFijoId, usoDeLaObra, ...fila }) => ({
      ...fila,
      bodegaId: bodegaId!,
      activoFijoId: activoFijoId!,
      usoDeLaObra: usoDeLaObra!,
      cantidad: -aDiezmilesimas(cantidad),
      devuelta: aDiezmilesimas(devuelta),
    }));
  }

  async devolucionesVigentesDe(documentoId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ numero: documentos.numero })
      .from(documentos)
      .where(
        and(
          eq(documentos.documentoRelacionadoId, documentoId),
          eq(documentos.clase, 'devolucion_de_obra'),
          eq(documentos.estado, 'vigente'),
        ),
      );
    return filas.map((fila) => `${NOMBRE_DE_CLASE.devolucion_de_obra} ${fila.numero}`);
  }
}
