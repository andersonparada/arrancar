import { and, count, eq, inArray, isNull, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { sumarDias } from '../../../core/calendario/dominio/fecha-iso.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PertenenciasALotes } from '../../aplicacion/puertos/pertenencias-a-lotes.js';
import type { HistoriaDelLote } from '../../dominio/errores-de-lotes.js';
import type { AnimalParaLote } from '../../dominio/pertenencia-a-lote.js';
import { animales } from './animales.tablas.js';
import { areteONombre } from './arete-o-nombre.js';
import { ubicaciones } from './historiales-de-animales.tablas.js';
import { animalesEnLotes } from './pertenencias-a-lotes.tablas.js';

/** Escribe la pertenencia y su copia en `animales.lote_id` juntas; RLS limita lo que se ve y se escribe. */
export class PertenenciasALotesDrizzle implements PertenenciasALotes {
  async animalesParaLote(animalIds: string[]): Promise<AnimalParaLote[]> {
    if (animalIds.length === 0) return [];
    return transaccionEnCurso()
      .select({
        id: animales.id,
        arete: areteONombre(animales),
        especie: animales.especie,
        estado: animales.estado,
        localidadId: animales.localidadId,
        loteId: animalesEnLotes.loteId,
        desdeEnLote: animalesEnLotes.desde,
        desdeEnUbicacion: ubicaciones.desde,
        fechaDeAlta: animales.fechaDeAlta,
      })
      .from(animales)
      .leftJoin(animalesEnLotes, and(eq(animalesEnLotes.animalId, animales.id), isNull(animalesEnLotes.hasta)))
      .innerJoin(ubicaciones, and(eq(ubicaciones.animalId, animales.id), isNull(ubicaciones.hasta)))
      .where(inArray(animales.id, animalIds));
  }

  async historiaDelLote(loteId: string): Promise<HistoriaDelLote> {
    const { rows } = await transaccionEnCurso().execute<HistoriaDelLote>(sql`
      select
        (select min(desde)::text from ganaderia.animales_en_lotes where lote_id = ${loteId}) as "primeraEntrada",
        (select (max(hasta) + 1)::text from ganaderia.animales_en_lotes where lote_id = ${loteId}) as "ultimaSalida",
        (select min(fecha)::text from ganaderia.traslados where lote_id = ${loteId} and anulado_en is null)
          as "primerTraslado"
    `);
    return rows[0]!;
  }

  async cabezasVigentes(loteId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ n: count() })
      .from(animalesEnLotes)
      .where(and(eq(animalesEnLotes.loteId, loteId), isNull(animalesEnLotes.hasta)));
    return fila?.n ?? 0;
  }

  async cabezasElDia(loteId: string, fecha: string): Promise<{ cabezas: number; completas: boolean }> {
    // `hasta` es el día anterior a la salida: quien salió ese día todavía estaba.
    const { rows } = await transaccionEnCurso().execute<{ cabezas: number; completas: boolean }>(sql`
      select
        (select count(distinct animal_id)::int from ganaderia.animales_en_lotes
          where lote_id = ${loteId} and desde <= ${fecha}::date and (hasta is null or hasta >= ${fecha}::date - 1))
          as cabezas,
        'empresas.localidades' = any (string_to_array(coalesce(current_setting('app.alcance_total', true), ''), ','))
          as completas
    `);
    return rows[0]!;
  }

  async agregar(animalIds: string[], destino: { loteId: string; fecha: string }): Promise<void> {
    if (animalIds.length === 0) return;
    const { loteId, fecha } = destino;
    await this.cerrarVigentes(animalIds, fecha);
    const empresaId = deLaTransaccion.empresa();
    await transaccionEnCurso()
      .insert(animalesEnLotes)
      .values(animalIds.map((animalId) => ({ empresaId, animalId, loteId, desde: fecha })));
    await transaccionEnCurso().update(animales).set({ loteId }).where(inArray(animales.id, animalIds));
  }

  async sacar(animalIds: string[], fecha: string): Promise<void> {
    if (animalIds.length === 0) return;
    await this.cerrarVigentes(animalIds, fecha);
    await transaccionEnCurso().update(animales).set({ loteId: null }).where(inArray(animales.id, animalIds));
  }

  private async cerrarVigentes(animalIds: string[], fecha: string): Promise<void> {
    await transaccionEnCurso()
      .update(animalesEnLotes)
      .set({ hasta: sumarDias(fecha, -1) })
      .where(and(inArray(animalesEnLotes.animalId, animalIds), isNull(animalesEnLotes.hasta)));
  }
}
