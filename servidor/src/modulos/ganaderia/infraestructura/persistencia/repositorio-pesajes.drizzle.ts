import { and, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  PesajeGuardado,
  RepositorioPesajes,
  RepositorioPesajesDeLote,
} from '../../aplicacion/puertos/repositorio-pesajes.js';
import type { Pesaje, PesajeId } from '../../dominio/pesaje.js';
import type { PesajeDeLote, PesajeDeLoteId } from '../../dominio/pesaje-de-lote.js';
import { mapeadorDePesaje, mapeadorDePesajeDeLote } from './pesaje.mapeador.js';
import { pesajes, pesajesDeLote } from './pesajes.tablas.js';

/**
 * Las tablas tienen seguridad por empresa y por la finca del animal (RLS de padre): ninguna consulta necesita filtrar
 * por ellas.
 */
export class RepositorioPesajesDrizzle implements RepositorioPesajes {
  async buscar(id: PesajeId): Promise<Pesaje | null> {
    const [fila] = await transaccionEnCurso().select().from(pesajes).where(eq(pesajes.id, id.valor));
    return fila ? mapeadorDePesaje.aEntidad(fila) : null;
  }

  async buscarPorClave(claveDeCaptura: string): Promise<PesajeGuardado | null> {
    const [fila] = await transaccionEnCurso().select().from(pesajes).where(eq(pesajes.claveDeCaptura, claveDeCaptura));
    return fila ? { pesaje: mapeadorDePesaje.aEntidad(fila), registradoPor: fila.creadoPor } : null;
  }

  /** `on conflict do nothing` no aborta la transacción: quien llama decide si fue un reintento o un día repetido. */
  async agregar(pesaje: Pesaje): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .insert(pesajes)
      .values(mapeadorDePesaje.aFila(pesaje))
      .onConflictDoNothing()
      .returning({ id: pesajes.id });
    return filas.length > 0;
  }

  async guardar(pesaje: Pesaje): Promise<void> {
    const { id, fecha, pesoKg, metodo, condicionCorporal } = pesaje.instantanea();
    await transaccionEnCurso()
      .update(pesajes)
      .set({ fecha, pesoKg, metodo, condicionCorporal })
      .where(eq(pesajes.id, id.valor));
  }

  async eliminar(pesaje: Pesaje): Promise<void> {
    await transaccionEnCurso().delete(pesajes).where(eq(pesajes.id, pesaje.id.valor));
  }

  async contarDelAnimal(animalId: string, fechaDeAlta: string): Promise<{ total: number; fueraDelAlta: number }> {
    const [fila] = await transaccionEnCurso()
      .select({
        total: sql<number>`count(*)::int`,
        fueraDelAlta: sql<number>`(count(*) filter (where ${pesajes.fecha} <> ${fechaDeAlta}))::int`,
      })
      .from(pesajes)
      .where(eq(pesajes.animalId, animalId));
    return { total: fila?.total ?? 0, fueraDelAlta: fila?.fueraDelAlta ?? 0 };
  }

  async moverPesoDelAlta(animalId: string, { desde, hasta }: { desde: string; hasta: string }): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .update(pesajes)
      .set({ fecha: hasta })
      .where(and(eq(pesajes.animalId, animalId), eq(pesajes.fecha, desde)))
      .returning({ pesoKg: pesajes.pesoKg });
    return fila?.pesoKg ?? null;
  }
}

export class RepositorioPesajesDeLoteDrizzle implements RepositorioPesajesDeLote {
  async buscar(id: PesajeDeLoteId): Promise<PesajeDeLote | null> {
    const [fila] = await transaccionEnCurso().select().from(pesajesDeLote).where(eq(pesajesDeLote.id, id.valor));
    return fila ? mapeadorDePesajeDeLote.aEntidad(fila) : null;
  }

  async agregar(pesaje: PesajeDeLote): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .insert(pesajesDeLote)
      .values(mapeadorDePesajeDeLote.aFila(pesaje))
      .onConflictDoNothing()
      .returning({ id: pesajesDeLote.id });
    return filas.length > 0;
  }

  async guardar(pesaje: PesajeDeLote): Promise<void> {
    const { id, fecha, cabezasPesadas, pesoTotalKg, observaciones } = pesaje.instantanea();
    await transaccionEnCurso()
      .update(pesajesDeLote)
      .set({ fecha, cabezasPesadas, pesoTotalKg, observaciones })
      .where(eq(pesajesDeLote.id, id.valor));
  }

  async eliminar(pesaje: PesajeDeLote): Promise<void> {
    await transaccionEnCurso().delete(pesajesDeLote).where(eq(pesajesDeLote.id, pesaje.id.valor));
  }
}
