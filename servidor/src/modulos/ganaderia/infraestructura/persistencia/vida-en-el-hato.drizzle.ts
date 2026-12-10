import { and, eq, isNull, max } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { SalidaDelAnimal, VidaEnElHato } from '../../aplicacion/puertos/vida-en-el-hato.js';
import { animales } from './animales.tablas.js';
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

const HISTORIALES: Historial[] = [categoriasDeAnimales, ubicaciones, propiedadesDeAnimales, animalesEnLotes].map(
  (t) => ({ tabla: t, animalId: t.animalId, desde: t.desde, hasta: t.hasta }),
);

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
    for (const { tabla, animalId: columna, desde } of HISTORIALES) {
      const [fila] = await transaccionEnCurso()
        .select({ valor: max(desde) })
        .from(tabla)
        .where(eq(columna, animalId));
      fechas.push(fila?.valor ? String(fila.valor) : null);
    }
    return fechas;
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
      .update(lactancias)
      .set({ hasta: fecha, motivoDeCierre: 'baja' })
      .where(and(eq(lactancias.hembraId, animalId), isNull(lactancias.hasta)));
    await tx.update(animales).set({ estado: 'dado_de_baja', bajaId }).where(eq(animales.id, animalId));
  }

  async reintegrar({ animalId, fecha }: SalidaDelAnimal): Promise<void> {
    const tx = transaccionEnCurso();
    for (const { tabla, animalId: columna, hasta } of HISTORIALES)
      await tx
        .update(tabla)
        .set({ [hasta.name]: null })
        .where(and(eq(columna, animalId), eq(hasta, fecha)));
    await tx
      .update(lactancias)
      .set({ hasta: null, motivoDeCierre: null })
      .where(
        and(eq(lactancias.hembraId, animalId), eq(lactancias.hasta, fecha), eq(lactancias.motivoDeCierre, 'baja')),
      );
    await tx.update(animales).set({ estado: 'en_hato', bajaId: null }).where(eq(animales.id, animalId));
  }
}
