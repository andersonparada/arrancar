import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeProduccionesEsperadas } from '../../aplicacion/puertos/producciones-esperadas.js';
import type { DatosDeProduccionEsperada } from '../../dominio/produccion-esperada.js';
import { produccionesEsperadas } from './producciones-esperadas.tablas.js';

/** La tabla tiene seguridad por empresa y localidad (RLS): ninguna consulta necesita filtrar por ellas. */
export class RepositorioDeProduccionesEsperadasDrizzle implements RepositorioDeProduccionesEsperadas {
  async reemplazar(
    ciclo: { id: string; empresaId: string; localidadId: string },
    producciones: readonly DatosDeProduccionEsperada[],
  ): Promise<void> {
    const transaccion = transaccionEnCurso();
    await transaccion.delete(produccionesEsperadas).where(eq(produccionesEsperadas.cicloId, ciclo.id));
    if (producciones.length === 0) return;
    await transaccion.insert(produccionesEsperadas).values(
      producciones.map((produccion) => ({
        ...produccion,
        cicloId: ciclo.id,
        empresaId: ciclo.empresaId,
        localidadId: ciclo.localidadId,
      })),
    );
  }
}
