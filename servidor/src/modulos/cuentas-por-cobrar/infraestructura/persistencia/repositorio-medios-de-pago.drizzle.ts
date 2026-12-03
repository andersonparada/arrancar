import { eq, isNotNull } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioMediosDePago } from '../../aplicacion/puertos/repositorio-medios-de-pago.js';
import type { MedioDePago, MedioDePagoId } from '../../dominio/medio-de-pago.js';
import { mapeadorDeMedioDePago } from './medio-de-pago.mapeador.js';
import { mediosDePago } from './catalogos-de-caja.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioMediosDePagoDrizzle implements RepositorioMediosDePago {
  async buscar(id: MedioDePagoId): Promise<MedioDePago | null> {
    const [fila] = await transaccionEnCurso().select().from(mediosDePago).where(eq(mediosDePago.id, id.valor));
    return fila ? mapeadorDeMedioDePago.aEntidad(fila) : null;
  }

  async agregar(medioDePago: MedioDePago): Promise<void> {
    await transaccionEnCurso().insert(mediosDePago).values(mapeadorDeMedioDePago.aFila(medioDePago));
  }

  async guardar(medioDePago: MedioDePago): Promise<void> {
    await transaccionEnCurso()
      .update(mediosDePago)
      .set(mapeadorDeMedioDePago.aFila(medioDePago))
      .where(eq(mediosDePago.id, medioDePago.id.valor));
  }

  async eliminar(medioDePago: MedioDePago): Promise<void> {
    await transaccionEnCurso().delete(mediosDePago).where(eq(mediosDePago.id, medioDePago.id.valor));
  }

  async haySembrados(): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: mediosDePago.id })
      .from(mediosDePago)
      .where(isNotNull(mediosDePago.claveDeSistema))
      .limit(1);
    return fila !== undefined;
  }

  async sembrar(medios: readonly MedioDePago[]): Promise<void> {
    const filas = medios.map((medio) => mapeadorDeMedioDePago.aFila(medio));
    await transaccionEnCurso().insert(mediosDePago).values(filas).onConflictDoNothing();
  }
}
