import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioTraslados } from '../../aplicacion/puertos/repositorio-traslados.js';
import type { Traslado, TrasladoId } from '../../dominio/traslado.js';
import { mapeadorDeTraslado } from './traslado.mapeador.js';
import { traslados } from './traslados.tablas.js';

/**
 * La tabla tiene seguridad por empresa y por finca (RLS): se lee con una de las dos fincas y se escribe solo con las
 * dos. La aplicación nunca borra un traslado y solo cambia las columnas de su anulación.
 */
export class RepositorioTrasladosDrizzle implements RepositorioTraslados {
  async buscar(id: TrasladoId): Promise<Traslado | null> {
    const [fila] = await transaccionEnCurso().select().from(traslados).where(eq(traslados.id, id.valor));
    return fila ? mapeadorDeTraslado.aEntidad(fila) : null;
  }

  async agregar(traslado: Traslado): Promise<void> {
    await transaccionEnCurso().insert(traslados).values(mapeadorDeTraslado.aFila(traslado));
  }

  async guardar(traslado: Traslado): Promise<boolean> {
    const { id, estado, anuladoEn, anuladoPor, motivoDeAnulacion } = traslado.instantanea();
    const filas = await transaccionEnCurso()
      .update(traslados)
      .set({ estado, anuladoEn, anuladoPor, motivoDeAnulacion })
      .where(eq(traslados.id, id.valor))
      .returning({ id: traslados.id });
    return filas.length > 0;
  }
}
