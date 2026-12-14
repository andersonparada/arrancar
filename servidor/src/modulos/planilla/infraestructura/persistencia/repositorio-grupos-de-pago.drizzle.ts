import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioGruposDePago } from '../../aplicacion/puertos/repositorio-grupos-de-pago.js';
import type { GrupoDePago, GrupoDePagoId } from '../../dominio/grupo-de-pago.js';
import { mapeadorDeGrupoDePago } from './grupo-de-pago.mapeador.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioGruposDePagoDrizzle implements RepositorioGruposDePago {
  async buscar(id: GrupoDePagoId): Promise<GrupoDePago | null> {
    const [fila] = await transaccionEnCurso().select().from(gruposDePago).where(eq(gruposDePago.id, id.valor));
    return fila ? mapeadorDeGrupoDePago.aEntidad(fila) : null;
  }

  async agregar(grupoDePago: GrupoDePago): Promise<void> {
    await transaccionEnCurso().insert(gruposDePago).values(mapeadorDeGrupoDePago.aFila(grupoDePago));
  }

  async guardar(grupoDePago: GrupoDePago): Promise<void> {
    await transaccionEnCurso()
      .update(gruposDePago)
      .set(mapeadorDeGrupoDePago.aFila(grupoDePago))
      .where(eq(gruposDePago.id, grupoDePago.id.valor));
  }

  async eliminar(grupoDePago: GrupoDePago): Promise<void> {
    await transaccionEnCurso().delete(gruposDePago).where(eq(gruposDePago.id, grupoDePago.id.valor));
  }
}
