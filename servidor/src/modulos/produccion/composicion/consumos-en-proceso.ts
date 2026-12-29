import { and, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import '../../core/contratos/inventarios-por-facturar.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { rutasDelModulo } from '../../core/modulos-sistema/rutas-del-modulo.js';
import { ordenes } from '../infraestructura/persistencia/ordenes.tablas.js';

async function lotesSinTerminar(ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const filas = await transaccionEnCurso()
    .select({ id: ordenes.id })
    .from(ordenes)
    .where(and(inArray(ordenes.id, ids), eq(ordenes.estado, 'abierta')));
  return filas.map((fila) => fila.id);
}

/** Responde qué salidas a un lote siguen en proceso porque el lote no se ha terminado. */
export function atenderLosConsumosEnProceso() {
  mediador.responder('produccion', 'inventarios.consumos_en_proceso', async ({ documentosDeOrigen }) => ({
    documentosDeOrigen: await lotesSinTerminar(documentosDeOrigen),
  }));
  return rutasDelModulo([]);
}
