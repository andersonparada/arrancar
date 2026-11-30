import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ModoDeBloqueo, RepositorioDeCajas } from '../../aplicacion/puertos/puertos-de-cajas.js';
import type { Caja, CajaId } from '../../dominio/caja.js';
import { mapeadorDeCaja } from './caja.mapeador.js';
import { cajas } from './cajas.tablas.js';

const BLOQUEO_POR_MODO = { actualizar: 'update', compartir: 'share' } as const;

/** La tabla tiene seguridad por empresa y por alcance (RLS): ninguna consulta necesita filtrar. */
export class RepositorioDeCajasDrizzle implements RepositorioDeCajas {
  async buscar(id: CajaId): Promise<Caja | null> {
    const [fila] = await transaccionEnCurso().select().from(cajas).where(eq(cajas.id, id.valor));
    return fila ? mapeadorDeCaja.aEntidad(fila) : null;
  }

  async bloquear(id: CajaId, modo: ModoDeBloqueo): Promise<Caja | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(cajas)
      .where(eq(cajas.id, id.valor))
      .for(BLOQUEO_POR_MODO[modo]);
    return fila ? mapeadorDeCaja.aEntidad(fila) : null;
  }

  async agregar(caja: Caja): Promise<void> {
    await transaccionEnCurso().insert(cajas).values(mapeadorDeCaja.aFila(caja));
  }

  async guardar(caja: Caja): Promise<void> {
    const { nombre, localidadId, bodegaId, activa } = mapeadorDeCaja.aFila(caja);
    await transaccionEnCurso()
      .update(cajas)
      .set({ nombre, localidadId, bodegaId, activa })
      .where(eq(cajas.id, caja.id.valor));
  }

  async eliminar(caja: Caja): Promise<void> {
    await transaccionEnCurso().delete(cajas).where(eq(cajas.id, caja.id.valor));
  }
}
