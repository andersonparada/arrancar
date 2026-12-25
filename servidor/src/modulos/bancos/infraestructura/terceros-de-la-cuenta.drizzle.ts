import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { TerceroElegible, TercerosDeLaCuenta } from '../aplicacion/puertos/terceros-de-la-cuenta.js';

/** La política por cuenta (RLS) oculta los de otras cuentas: la llave foránea sola no lo impediría. */
export class TercerosDeLaCuentaDrizzle implements TercerosDeLaCuenta {
  async buscar(terceroId: string): Promise<TerceroElegible | null> {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: terceros.nombreMostrar, activo: terceros.activo })
      .from(terceros)
      .where(eq(terceros.id, terceroId))
      .limit(1);
    return fila ?? null;
  }
}
