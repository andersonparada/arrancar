import { and, between, eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LectorDeDatosFaltantes } from '../../aplicacion/prestacion-anual/puertos.js';
import { novedades } from './novedades.tablas.js';
import { lista } from './pendientes-para-finiquito.js';

type Rango = { desde: string; hasta: string };

export class LectorDeDatosFaltantesDrizzle implements LectorDeDatosFaltantes {
  async sinOrdinariaAprobada(trabajadorIds: readonly string[], { desde, hasta }: Rango): Promise<Set<string>> {
    if (trabajadorIds.length === 0) return new Set();
    const ids = lista([...trabajadorIds], 'uuid');
    const { rows } = await transaccionEnCurso().execute<{ id: string }>(
      sql`select planilla.sin_ordinaria_aprobada(${ids}, ${desde}::date, ${hasta}::date) as id`,
    );
    return new Set(rows.map(({ id }) => id));
  }

  async conPermisoSinGoce(trabajadorIds: readonly string[], { desde, hasta }: Rango): Promise<Set<string>> {
    if (trabajadorIds.length === 0) return new Set();
    const filas = await transaccionEnCurso()
      .selectDistinct({ id: novedades.trabajadorId })
      .from(novedades)
      .where(
        and(
          inArray(novedades.trabajadorId, [...trabajadorIds]),
          eq(novedades.estado, 'vigente'),
          eq(novedades.motivoDeAusencia, 'permiso_sin_goce'),
          between(novedades.fecha, desde, hasta),
        ),
      );
    return new Set(filas.map(({ id }) => id));
  }
}
