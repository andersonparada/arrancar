import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { TercerosVisibles } from '../../aplicacion/puertos/terceros-visibles.js';

/** Lee `terceros.terceros`, que tiene seguridad por cuenta: solo ve los de la cuenta de la empresa activa. */
export class TercerosVisiblesDrizzle implements TercerosVisibles {
  async existe(terceroId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: terceros.id })
      .from(terceros)
      .where(eq(terceros.id, terceroId))
      .limit(1);
    return fila !== undefined;
  }
}
