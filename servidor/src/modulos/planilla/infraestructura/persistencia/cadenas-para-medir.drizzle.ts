/** A qué órdenes del mismo embargo continúa cada una, para no contarlas dos veces al medir. */
import { inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { antecesorasDe } from '../../dominio/embargos/continuacion.js';
import type { Fila } from './descuento-de-calculo.mapeador.js';
import { ordenesDeEmbargo } from './ordenes-de-embargo.tablas.js';

export async function antecesorasPorOrden(filas: readonly Fila[]): Promise<ReadonlyMap<string, string[]>> {
  const originales = await transaccionEnCurso()
    .select({ descuentoId: ordenesDeEmbargo.descuentoId, originalId: ordenesDeEmbargo.ordenOriginalId })
    .from(ordenesDeEmbargo)
    .where(
      inArray(
        ordenesDeEmbargo.descuentoId,
        filas.map(({ id }) => id),
      ),
    );
  const originalDe = new Map(originales.map((orden) => [orden.descuentoId, orden.originalId]));
  return antecesorasDe(
    filas.map(({ id, registradoEn, estado, causaDelCierre }) => ({
      id,
      originalId: originalDe.get(id) ?? null,
      registradaEn: registradoEn,
      descartada: estado === 'anulado' || causaDelCierre === 'error_de_registro',
    })),
  );
}
