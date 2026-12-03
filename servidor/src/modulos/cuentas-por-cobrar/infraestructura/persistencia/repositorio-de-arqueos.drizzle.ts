import { and, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeArqueos } from '../../aplicacion/puertos/puertos-de-arqueos.js';
import type { Arqueo } from '../../dominio/arqueo.js';
import { mapeadorDeArqueo } from './arqueo.mapeador.js';
import { arqueos } from './turnos.tablas.js';

/** La tabla tiene seguridad por empresa y por alcance de la caja (RLS): solo ve y escribe los arqueos de sus cajas. */
export class RepositorioDeArqueosDrizzle implements RepositorioDeArqueos {
  async agregar(arqueo: Arqueo): Promise<void> {
    await transaccionEnCurso().insert(arqueos).values(mapeadorDeArqueo.aFila(arqueo));
  }

  async bloquear(id: string): Promise<Arqueo | null> {
    const [fila] = await transaccionEnCurso().select().from(arqueos).where(eq(arqueos.id, id)).for('update');
    return fila ? mapeadorDeArqueo.aEntidad(fila) : null;
  }

  async deCierreVigente(turnoId: string): Promise<Arqueo | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(arqueos)
      .where(and(eq(arqueos.turnoId, turnoId), eq(arqueos.clase, 'de_cierre'), eq(arqueos.estado, 'vigente')))
      .for('update');
    return fila ? mapeadorDeArqueo.aEntidad(fila) : null;
  }

  async guardarAnulacion(
    arqueo: Arqueo,
    { anuladoPor, motivo }: { anuladoPor: string; motivo: string },
  ): Promise<void> {
    await transaccionEnCurso()
      .update(arqueos)
      .set({ estado: 'anulada', anuladoEn: sql`now()`, anuladoPor, motivoDeAnulacion: motivo })
      .where(eq(arqueos.id, arqueo.id.valor));
  }
}
