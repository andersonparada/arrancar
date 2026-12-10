import { and, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FiestaDeLaLocalidad, LectorDeFiestas } from '../../aplicacion/puertos/puertos-de-calculo.js';
import { fiestasLocales } from './fiestas-locales.tablas.js';

/** Lee las fiestas locales activas de las localidades (la seguridad por localidad, RLS, limita lo que se ve). */
export class LectorDeFiestasDrizzle implements LectorDeFiestas {
  async activasDe(localidadIds: string[]): Promise<FiestaDeLaLocalidad[]> {
    if (localidadIds.length === 0) return [];
    return transaccionEnCurso()
      .select({
        localidadId: fiestasLocales.localidadId,
        nombre: fiestasLocales.nombre,
        medioDia: fiestasLocales.medioDia,
        repeticion: fiestasLocales.repeticion,
        mes: fiestasLocales.mes,
        dia: fiestasLocales.dia,
        fecha: fiestasLocales.fecha,
      })
      .from(fiestasLocales)
      .where(and(inArray(fiestasLocales.localidadId, localidadIds), eq(fiestasLocales.activo, true)));
  }
}
