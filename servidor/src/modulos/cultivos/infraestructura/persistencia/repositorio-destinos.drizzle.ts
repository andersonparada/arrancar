import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDestinos } from '../../aplicacion/puertos/repositorio-destinos.js';
import type { Destino, DestinoId } from '../../dominio/destino.js';
import { ciclos } from './ciclos.tablas.js';
import { productosDeCultivo } from './productos-de-cultivo.tablas.js';
import { mapeadorDeDestino } from './destino.mapeador.js';
import { destinos } from './destinos.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioDestinosDrizzle implements RepositorioDestinos {
  async buscar(id: DestinoId): Promise<Destino | null> {
    const [fila] = await transaccionEnCurso().select().from(destinos).where(eq(destinos.id, id.valor));
    return fila ? mapeadorDeDestino.aEntidad(fila) : null;
  }

  async agregar(destino: Destino): Promise<void> {
    await transaccionEnCurso().insert(destinos).values(mapeadorDeDestino.aFila(destino));
  }

  async guardar(destino: Destino): Promise<void> {
    await transaccionEnCurso()
      .update(destinos)
      .set(mapeadorDeDestino.aFila(destino))
      .where(eq(destinos.id, destino.id.valor));
  }

  async eliminar(id: DestinoId): Promise<void> {
    await transaccionEnCurso().delete(destinos).where(eq(destinos.id, id.valor));
  }

  async enUso(id: DestinoId): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: productosDeCultivo.id })
      .from(productosDeCultivo)
      .where(eq(productosDeCultivo.destinoId, id.valor))
      .limit(1);
    if (fila !== undefined) return true;
    const [deCiclo] = await transaccionEnCurso()
      .select({ id: ciclos.id })
      .from(ciclos)
      .where(eq(ciclos.destinoId, id.valor))
      .limit(1);
    return deCiclo !== undefined;
  }
}
