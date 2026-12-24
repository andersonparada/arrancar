import { inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';
import type { recibos } from './recibos.tablas.js';

type Aviso = (typeof recibos.$inferSelect)['avisos'][number];

/** El expediente de cada orden que un aviso del finiquito nombra, para decir de cuál se trata. */
export async function expedientesDeLosAvisos(avisos: readonly Aviso[]): Promise<Map<string, string>> {
  const ids = avisos.flatMap(({ codigo, detalle }) =>
    codigo === 'embargo_activo_en_terminacion' && detalle ? [detalle] : [],
  );
  if (ids.length === 0) return new Map();
  const { id, expediente } = descuentosProgramados;
  const filas = await transaccionEnCurso()
    .select({ id, expediente })
    .from(descuentosProgramados)
    .where(inArray(id, ids));
  return new Map(filas.flatMap((fila) => (fila.expediente ? [[fila.id, fila.expediente] as const] : [])));
}

export function conExpediente(aviso: Aviso, expedientes: ReadonlyMap<string, string>) {
  const expediente =
    aviso.codigo === 'embargo_activo_en_terminacion' ? expedientes.get(aviso.detalle ?? '') : undefined;
  return expediente === undefined ? aviso : { ...aviso, expediente };
}
