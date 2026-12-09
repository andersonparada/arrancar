import { and, eq, gte, inArray, sql } from 'drizzle-orm';
import { sumarDias } from '../../../core/calendario/dominio/fecha-iso.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  RestitucionDeTraslado,
  RestitucionesDeTraslados,
  UbicacionDeTraslado,
} from '../../aplicacion/puertos/movimientos-del-hato.js';
import { animales } from './animales.tablas.js';
import { ubicaciones } from './historiales-de-animales.tablas.js';
import { lotes } from './lotes.tablas.js';
import { animalesEnLotes } from './pertenencias-a-lotes.tablas.js';

/** Deshace un traslado; RLS exige el alcance de las fincas de cada animal. */
export class RestitucionesDeTrasladosDrizzle implements RestitucionesDeTraslados {
  async ubicacionesDelTraslado(trasladoId: string): Promise<UbicacionDeTraslado[]> {
    return transaccionEnCurso()
      .select({
        animalId: ubicaciones.animalId,
        hasta: ubicaciones.hasta,
        loteId: animalesEnLotes.loteId,
        loteLocalidadId: lotes.localidadId,
      })
      .from(ubicaciones)
      .leftJoin(
        animalesEnLotes,
        and(eq(animalesEnLotes.animalId, ubicaciones.animalId), gte(animalesEnLotes.desde, ubicaciones.desde)),
      )
      .leftJoin(lotes, eq(lotes.id, animalesEnLotes.loteId))
      .where(eq(ubicaciones.trasladoId, trasladoId));
  }

  async restituir({ trasladoId, fecha, loteQueSeMovio }: RestitucionDeTraslado): Promise<void> {
    const tx = transaccionEnCurso();
    const propias = await this.ubicacionesDelTraslado(trasladoId);
    const animalIds = [...new Set(propias.map((ubicacion) => ubicacion.animalId))];
    if (animalIds.length === 0) return;
    await tx.delete(ubicaciones).where(eq(ubicaciones.trasladoId, trasladoId));
    await tx
      .update(ubicaciones)
      .set({ hasta: null })
      .where(and(inArray(ubicaciones.animalId, animalIds), eq(ubicaciones.hasta, sumarDias(fecha, -1))));
    if (loteQueSeMovio === null) return this.copiarLaUbicacion(animalIds);
    await this.devolverElLote(animalIds, loteQueSeMovio);
  }

  /** Cada animal vuelve a copiar la finca y el potrero de su ubicación vigente (la que se reabrió). */
  private async copiarLaUbicacion(animalIds: string[]): Promise<void> {
    await transaccionEnCurso().execute(sql`
      update ganaderia.animales a
      set localidad_id = u.localidad_id, parcela_id = u.parcela_id
      from ganaderia.ubicaciones u
      where u.animal_id = a.id and u.hasta is null
        and a.id in (${sql.join(
          animalIds.map((id) => sql`${id}::uuid`),
          sql`, `,
        )})
    `);
  }

  /** Igual que al ir: se suelta el lote de sus animales, regresa a su finca y vuelve a ponerse a los que lo tenían. */
  private async devolverElLote(
    animalIds: string[],
    { loteId, localidadDeOrigenId }: NonNullable<RestitucionDeTraslado['loteQueSeMovio']>,
  ): Promise<void> {
    const tx = transaccionEnCurso();
    const soltados = await tx
      .update(animales)
      .set({ loteId: null })
      .where(and(inArray(animales.id, animalIds), eq(animales.loteId, loteId)))
      .returning({ id: animales.id });
    await tx.update(lotes).set({ localidadId: localidadDeOrigenId }).where(eq(lotes.id, loteId));
    await this.copiarLaUbicacion(animalIds);
    if (soltados.length === 0) return;
    await tx
      .update(animales)
      .set({ loteId })
      .where(
        inArray(
          animales.id,
          soltados.map((animal) => animal.id),
        ),
      );
  }
}
