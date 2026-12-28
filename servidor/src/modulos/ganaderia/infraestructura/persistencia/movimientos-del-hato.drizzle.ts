import { areteONombre } from './arete-o-nombre.js';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { sumarDias } from '../../../core/calendario/dominio/fecha-iso.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DestinoDeMovimiento, MovimientosDelHato } from '../../aplicacion/puertos/movimientos-del-hato.js';
import type { AnimalParaMover } from '../../dominio/movimiento-de-animales.js';
import { animales } from './animales.tablas.js';
import { ubicaciones } from './historiales-de-animales.tablas.js';
import { lotes } from './lotes.tablas.js';
import { animalesEnLotes } from './pertenencias-a-lotes.tablas.js';

/** El animal con su ubicación vigente (de donde sale la fecha desde la que está ahí). */
const columnasParaMover = {
  id: animales.id,
  arete: areteONombre(animales),
  especie: animales.especie,
  categoria: animales.categoria,
  estado: animales.estado,
  localidadId: animales.localidadId,
  parcelaId: animales.parcelaId,
  loteId: animales.loteId,
  desdeEnUbicacion: ubicaciones.desde,
  desdeEnLote: animalesEnLotes.desde,
};

/** Mueve a los animales: la ubicación nueva y las copias de `animales` van juntas; RLS exige el alcance de la finca. */
export class MovimientosDelHatoDrizzle implements MovimientosDelHato {
  async animales(animalIds: string[]): Promise<AnimalParaMover[]> {
    if (animalIds.length === 0) return [];
    return this.consulta().where(inArray(animales.id, animalIds));
  }

  async animalesDelLote(loteId: string): Promise<AnimalParaMover[]> {
    return this.consulta().where(and(eq(animales.loteId, loteId), eq(animales.estado, 'en_hato')));
  }

  async reubicar(animalIds: string[], destino: DestinoDeMovimiento): Promise<void> {
    const { fecha, localidadId, parcelaId, trasladoId } = destino;
    const tx = transaccionEnCurso();
    await tx
      .update(ubicaciones)
      .set({ hasta: sumarDias(fecha, -1) })
      .where(and(inArray(ubicaciones.animalId, animalIds), isNull(ubicaciones.hasta)));
    const empresaId = deLaTransaccion.empresa();
    await tx
      .insert(ubicaciones)
      .values(animalIds.map((animalId) => ({ empresaId, animalId, desde: fecha, localidadId, parcelaId, trasladoId })));
    await this.copiarElDestino(animalIds, destino);
  }

  /**
   * `animales.lote_id` solo vale en la finca del lote (llave compuesta): si el lote viaja, se suelta de sus animales,
   * se cambia la finca del lote y se vuelve a ponerlo con la finca nueva; si los animales cambian de finca solos,
   * salen de su lote (y su pertenencia termina el día anterior).
   */
  private async copiarElDestino(animalIds: string[], destino: DestinoDeMovimiento): Promise<void> {
    const { localidadId, parcelaId, loteQueSeMueve, sacarDelLote } = destino;
    const tx = transaccionEnCurso();
    if (loteQueSeMueve !== null) {
      await tx.update(animales).set({ loteId: null }).where(inArray(animales.id, animalIds));
      await tx.update(lotes).set({ localidadId, instalacionId: null }).where(eq(lotes.id, loteQueSeMueve));
      await tx
        .update(animales)
        .set({ localidadId, parcelaId, loteId: loteQueSeMueve })
        .where(inArray(animales.id, animalIds));
      return;
    }
    if (sacarDelLote) await this.cerrarPertenencias(animalIds, destino);
    await tx
      .update(animales)
      .set({ localidadId, parcelaId, ...(sacarDelLote ? { loteId: null } : {}) })
      .where(inArray(animales.id, animalIds));
  }

  /** La pertenencia termina el día anterior (o el mismo día en que empezó, si empezó el día del traslado). */
  private async cerrarPertenencias(animalIds: string[], { fecha, trasladoId }: DestinoDeMovimiento): Promise<void> {
    await transaccionEnCurso()
      .update(animalesEnLotes)
      .set({
        hasta: sql`greatest(${animalesEnLotes.desde}, ${sumarDias(fecha, -1)}::date)`,
        cerradaPorTrasladoId: trasladoId,
      })
      .where(and(inArray(animalesEnLotes.animalId, animalIds), isNull(animalesEnLotes.hasta)));
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnasParaMover)
      .from(animales)
      .innerJoin(ubicaciones, and(eq(ubicaciones.animalId, animales.id), isNull(ubicaciones.hasta)))
      .leftJoin(animalesEnLotes, and(eq(animalesEnLotes.animalId, animales.id), isNull(animalesEnLotes.hasta)));
  }
}
