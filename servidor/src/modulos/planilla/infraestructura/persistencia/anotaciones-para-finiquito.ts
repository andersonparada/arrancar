import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { HistorialDeLaPersona } from '../../aplicacion/puertos/puertos-de-finiquito.js';
import { lista, type Fila } from './pendientes-para-finiquito.js';

const anotacionDe = (fila: Fila) => ({
  fecha: String(fila['fecha']),
  cantidad: fila['cantidad'] === null ? null : String(fila['cantidad']),
  suspension: fila['suspension'] === true,
  igss: fila['igss'] === true,
  fechaAncla: String(fila['fecha_ancla']),
});

/**
 * Las suspensiones y los días pagados de cada persona, de toda la empresa sin limitar por alcance de localidad o grupo
 * (`planilla.ausencias_para_finiquito`).
 */
export async function anotarAnotaciones(historiales: Map<string, HistorialDeLaPersona>): Promise<void> {
  const ids = lista([...historiales.keys()], 'uuid');
  const consulta = sql`select * from planilla.ausencias_para_finiquito(${ids})`;
  for (const fila of (await transaccionEnCurso().execute<Fila>(consulta)).rows) {
    const destino = historiales.get(String(fila['trabajador_id']));
    if (destino !== undefined) (destino.anotaciones ??= []).push(anotacionDe(fila));
  }
}
