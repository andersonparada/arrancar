import { and, eq, isNull, max, sql } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { SalidaDelAnimal, VidaEnElHato } from '../../aplicacion/puertos/vida-en-el-hato.js';
import { animales } from './animales.tablas.js';
import { lotes } from './lotes.tablas.js';
import { categoriasDeAnimales, propiedadesDeAnimales, ubicaciones } from './historiales-de-animales.tablas.js';
import { lactancias } from './partos.tablas.js';
import { animalesEnLotes } from './pertenencias-a-lotes.tablas.js';

/** Un historial del animal: su tabla y las columnas con que se cierra y se reabre. */
interface Historial {
  tabla: PgTable;
  animalId: PgColumn;
  desde: PgColumn;
  hasta: PgColumn;
}

const aHistorial = (t: { animalId: PgColumn; desde: PgColumn; hasta: PgColumn } & PgTable): Historial => ({
  tabla: t,
  animalId: t.animalId,
  desde: t.desde,
  hasta: t.hasta,
});

/** Los que se cierran y reabren por la fecha; el de lotes tiene su propia regla (marca de la baja, lote y finca). */
const HISTORIALES: Historial[] = [categoriasDeAnimales, ubicaciones, propiedadesDeAnimales].map(aHistorial);
const DESDE_DE_LOS_HISTORIALES: Historial[] = [...HISTORIALES, aHistorial(animalesEnLotes)];

/**
 * Cierra y reabre, en una sola transacción, lo que una baja cambia del animal. Cierra a la fecha de la baja el
 * historial que sigue abierto; al reintegrar reabre lo que quedó cerrado exactamente en esa fecha (nada posterior pudo
 * abrirse: una baja no se anula con movimientos más nuevos del animal, porque no los hubo).
 */
export class VidaEnElHatoDrizzle implements VidaEnElHato {
  async ultimoMovimiento(animalId: string): Promise<string> {
    const fechas = [
      ...(await this.desdeDeLosHistoriales(animalId)),
      ...(await this.desdeDeLaLactanciaYElAlta(animalId)),
    ];
    return fechas.reduce<string>((ultimo, fecha) => (fecha !== null && fecha > ultimo ? fecha : ultimo), '');
  }

  private async desdeDeLosHistoriales(animalId: string): Promise<(string | null)[]> {
    const fechas: (string | null)[] = [];
    for (const { tabla, animalId: columna, desde } of DESDE_DE_LOS_HISTORIALES) {
      const [fila] = await transaccionEnCurso()
        .select({ valor: max(desde) })
        .from(tabla)
        .where(eq(columna, animalId));
      fechas.push(fila?.valor ? String(fila.valor) : null);
    }
    fechas.push(await this.diaDeLaUltimaSalidaDeLote(animalId));
    return fechas;
  }

  /** El día en que el animal dejó el lote (el siguiente a su último `hasta`): una baja no puede ser anterior. */
  private async diaDeLaUltimaSalidaDeLote(animalId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ dia: sql<string | null>`(max(${animalesEnLotes.hasta}) + 1)::text` })
      .from(animalesEnLotes)
      .where(and(eq(animalesEnLotes.animalId, animalId), isNull(animalesEnLotes.cerradaPorBajaId)));
    return fila?.dia ?? null;
  }

  private async desdeDeLaLactanciaYElAlta(animalId: string): Promise<(string | null)[]> {
    const tx = transaccionEnCurso();
    const [lactancia] = await tx
      .select({ valor: max(lactancias.desde) })
      .from(lactancias)
      .where(eq(lactancias.hembraId, animalId));
    const [alta] = await tx.select({ fecha: animales.fechaDeAlta }).from(animales).where(eq(animales.id, animalId));
    return [lactancia?.valor ?? null, alta?.fecha ?? null];
  }

  async darDeBaja({ animalId, bajaId, fecha }: SalidaDelAnimal): Promise<void> {
    const tx = transaccionEnCurso();
    for (const { tabla, animalId: columna, hasta } of HISTORIALES)
      await tx
        .update(tabla)
        .set({ [hasta.name]: fecha })
        .where(and(eq(columna, animalId), isNull(hasta)));
    await tx
      .update(animalesEnLotes)
      .set({ hasta: fecha, cerradaPorBajaId: bajaId })
      .where(and(eq(animalesEnLotes.animalId, animalId), isNull(animalesEnLotes.hasta)));
    await tx
      .update(lactancias)
      .set({ hasta: fecha, motivoDeCierre: 'baja' })
      .where(and(eq(lactancias.hembraId, animalId), isNull(lactancias.hasta)));
    await tx.update(animales).set({ estado: 'dado_de_baja', bajaId }).where(eq(animales.id, animalId));
  }

  async reintegrar({ animalId, bajaId, fecha }: SalidaDelAnimal): Promise<void> {
    const tx = transaccionEnCurso();
    for (const { tabla, animalId: columna, hasta } of HISTORIALES)
      await tx
        .update(tabla)
        .set({ [hasta.name]: null })
        .where(and(eq(columna, animalId), eq(hasta, fecha)));
    await this.reintegrarAlLote(animalId, bajaId);
    await tx
      .update(lactancias)
      .set({ hasta: null, motivoDeCierre: null })
      .where(
        and(eq(lactancias.hembraId, animalId), eq(lactancias.hasta, fecha), eq(lactancias.motivoDeCierre, 'baja')),
      );
    await tx.update(animales).set({ estado: 'en_hato', bajaId: null }).where(eq(animales.id, animalId));
  }

  /**
   * Reabre la pertenencia que cerró esta baja solo si el lote sigue abierto y en la finca del animal; si no, el animal
   * vuelve sin lote y la pertenencia queda cerrada.
   */
  private async reintegrarAlLote(animalId: string, bajaId: string): Promise<void> {
    const tx = transaccionEnCurso();
    const [pertenencia] = await tx
      .select({ id: animalesEnLotes.id, loteId: animalesEnLotes.loteId })
      .from(animalesEnLotes)
      .innerJoin(lotes, eq(lotes.id, animalesEnLotes.loteId))
      .innerJoin(animales, eq(animales.id, animalesEnLotes.animalId))
      .where(
        and(
          eq(animalesEnLotes.animalId, animalId),
          eq(animalesEnLotes.cerradaPorBajaId, bajaId),
          eq(lotes.estado, 'abierto'),
          eq(lotes.localidadId, animales.localidadId),
        ),
      );
    if (pertenencia)
      await tx
        .update(animalesEnLotes)
        .set({ hasta: null, cerradaPorBajaId: null })
        .where(eq(animalesEnLotes.id, pertenencia.id));
    await tx
      .update(animales)
      .set({ loteId: pertenencia?.loteId ?? null })
      .where(eq(animales.id, animalId));
  }
}
