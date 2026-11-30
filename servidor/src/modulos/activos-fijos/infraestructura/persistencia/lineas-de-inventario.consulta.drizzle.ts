import { and, asc, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LineaConEstadoDelInventario } from '../../aplicacion/puertos/consultas-inventarios.js';
import { activos } from './activos.tablas.js';
import { inventarioLineas } from './inventario-lineas.tablas.js';
import { inventarios } from './inventarios.tablas.js';

/** Las columnas de la línea, del activo como está hoy y del estado del inventario (diseño §6.10). */
export const columnasDeLineaConActivo = {
  inventarioId: inventarioLineas.inventarioId,
  activoId: inventarioLineas.activoId,
  codigo: activos.codigo,
  descripcion: activos.descripcion,
  resultado: inventarioLineas.resultado,
  cantidadEsperada: inventarioLineas.cantidadEsperada,
  cantidadEncontrada: inventarioLineas.cantidadEncontrada,
  localidadEncontradaId: inventarioLineas.localidadEncontradaId,
  estadoFisico: inventarioLineas.estadoFisico,
  observacion: inventarioLineas.observacion,
  contadoEn: inventarioLineas.contadoEn,
  leidoPorQr: inventarioLineas.leidoPorQr,
  estadoDelActivo: activos.estado,
  cantidadActual: activos.cantidad,
  localidadActualId: activos.localidadId,
  estadoDelInventario: inventarios.estado,
};

/** Las líneas de un inventario unidas al activo (hoy) y al inventario, por código del activo. */
export function lineasConActivo(inventarioId: string, activoId?: string) {
  const condicion = activoId
    ? and(eq(inventarioLineas.inventarioId, inventarioId), eq(inventarioLineas.activoId, activoId))
    : eq(inventarioLineas.inventarioId, inventarioId);
  return transaccionEnCurso()
    .select(columnasDeLineaConActivo)
    .from(inventarioLineas)
    .innerJoin(activos, eq(activos.id, inventarioLineas.activoId))
    .innerJoin(inventarios, eq(inventarios.id, inventarioLineas.inventarioId))
    .where(condicion)
    .orderBy(asc(sql`upper(${activos.codigo})`));
}

/** Una línea para proponer; `null` si el activo no está en el inventario. */
export async function lineaConEstado(
  inventarioId: string,
  activoId: string,
): Promise<LineaConEstadoDelInventario | null> {
  const [fila] = await lineasConActivo(inventarioId, activoId);
  return fila ?? null;
}
