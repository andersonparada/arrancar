import { and, eq, gte, inArray, sql } from 'drizzle-orm';
import { sumarDias } from '../../../core/calendario/dominio/fecha-iso.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  RestitucionDeTraslado,
  RestitucionesDeTraslados,
  SalidaDeLote,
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

  async salidasDeLote(trasladoId: string): Promise<SalidaDeLote[]> {
    const { rows } = await transaccionEnCurso().execute<SalidaDeLote & { pertenenciaId: string }>(sql`
      select p.id as "pertenenciaId", p.animal_id as "animalId", p.lote_id as "loteId",
        (l.estado = 'abierto') as "loteAbierto", l.localidad_id as "loteLocalidadId",
        o.localidad_id as "localidadDeOrigenId"
      from ganaderia.ubicaciones u
      join ganaderia.ubicaciones o on o.animal_id = u.animal_id and o.hasta = u.desde - 1
      join ganaderia.animales a on a.id = u.animal_id and a.lote_id is null
      join ganaderia.animales_en_lotes p on p.animal_id = u.animal_id and p.cerrada_por_traslado_id = u.traslado_id
      join ganaderia.lotes l on l.id = p.lote_id
      where u.traslado_id = ${trasladoId} and o.localidad_id <> u.localidad_id
    `);
    return rows;
  }

  async restituir({ trasladoId, fecha, loteQueSeMovio }: RestitucionDeTraslado): Promise<void> {
    const tx = transaccionEnCurso();
    const salidas = loteQueSeMovio === null ? await this.salidasDeLote(trasladoId) : [];
    const propias = await this.ubicacionesDelTraslado(trasladoId);
    const animalIds = [...new Set(propias.map((ubicacion) => ubicacion.animalId))];
    if (animalIds.length === 0) return;
    await tx.delete(ubicaciones).where(eq(ubicaciones.trasladoId, trasladoId));
    await tx
      .update(ubicaciones)
      .set({ hasta: null })
      .where(and(inArray(ubicaciones.animalId, animalIds), eq(ubicaciones.hasta, sumarDias(fecha, -1))));
    if (loteQueSeMovio === null) {
      await this.copiarLaUbicacion(animalIds);
      return this.volverAlLote(salidas);
    }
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

  /** Reabre la pertenencia que el traslado cerró y vuelve a copiar el lote en el animal (ya está en la finca del lote). */
  private async volverAlLote(salidas: SalidaDeLote[]): Promise<void> {
    const tx = transaccionEnCurso();
    for (const { animalId, loteId } of salidas) {
      await tx.execute(sql`
        update ganaderia.animales_en_lotes set hasta = null, cerrada_por_traslado_id = null
        where animal_id = ${animalId} and lote_id = ${loteId} and hasta is not null
          and desde = (select max(desde) from ganaderia.animales_en_lotes where animal_id = ${animalId})
      `);
      await tx.update(animales).set({ loteId }).where(eq(animales.id, animalId));
    }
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
    // Solo la pierde si regresa de otra finca: un traslado de potrero a potrero no la toca.
    const instalacionId = sql`case when ${lotes.localidadId} = ${localidadDeOrigenId} then ${lotes.instalacionId} end`;
    await tx.update(lotes).set({ localidadId: localidadDeOrigenId, instalacionId }).where(eq(lotes.id, loteId));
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
