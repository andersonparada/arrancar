import { and, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RentasDelCiclo } from '../../aplicacion/puertos/renta-en-especie.js';
import { asignaciones } from './asignaciones.tablas.js';

/** La renta en especie vigente de un ciclo, por contrato y artículo, con la seguridad por localidad de quien consulta. */
export class RentasDelCicloDrizzle implements RentasDelCiclo {
  async devengadasPorContrato(cicloId: string) {
    const filas = await transaccionEnCurso()
      .select({
        contratoId: asignaciones.contratoId,
        articuloId: asignaciones.articuloId,
        cantidad: sql<string>`sum(${asignaciones.cantidad})::text`,
      })
      .from(asignaciones)
      .where(
        and(
          eq(asignaciones.cicloId, cicloId),
          eq(asignaciones.origen, 'renta_en_especie'),
          eq(asignaciones.estado, 'vigente'),
        ),
      )
      .groupBy(asignaciones.contratoId, asignaciones.articuloId);
    return filas.flatMap(({ contratoId, articuloId, cantidad }) =>
      contratoId && articuloId ? [{ contratoId, articuloId, cantidad }] : [],
    );
  }
}
