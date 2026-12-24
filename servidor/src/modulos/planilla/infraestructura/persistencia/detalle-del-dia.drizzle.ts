import { and, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DetalleDelDia } from '../../aplicacion/puertos/puertos-de-correccion-de-dias.js';
import { asistenciasDelDia } from './dias-de-cuadrilla.tablas.js';
import { revisionesDelDia } from './revisiones-y-borradores-del-dia.tablas.js';
import { renglonesDelDia, tarjetasDelDia } from './tarjetas-del-dia.tablas.js';

/** Lo vigente de un día, una consulta por tabla. */
export async function detalleDelDia(diaId: string): Promise<DetalleDelDia> {
  const tx = transaccionEnCurso();
  const de = <
    T extends typeof asistenciasDelDia | typeof tarjetasDelDia | typeof renglonesDelDia | typeof revisionesDelDia,
  >(
    tabla: T,
  ) => and(eq(tabla.diaId, diaId), eq(tabla.vigente, true));
  const a = asistenciasDelDia;
  return {
    asistencias: await tx.select().from(a).where(de(a)),
    tarjetas: await tx.select().from(tarjetasDelDia).where(de(tarjetasDelDia)),
    renglones: await tx.select().from(renglonesDelDia).where(de(renglonesDelDia)),
    revisiones: await tx.select().from(revisionesDelDia).where(de(revisionesDelDia)),
  };
}
