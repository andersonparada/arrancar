import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { TercerosDeLaCuenta } from '../aplicacion/puertos/puertos-de-pagos.js';

/**
 * Los terceros de la cuenta de la transacción: la política por cuenta (RLS) oculta los de otras cuentas, así que un id
 * ajeno no existe. La llave foránea simple de las tablas de Planilla no basta para impedirlo.
 */
export class TercerosDeLaCuentaDrizzle implements TercerosDeLaCuenta {
  async existe(terceroId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: terceros.id })
      .from(terceros)
      .where(eq(terceros.id, terceroId))
      .limit(1);
    return fila !== undefined;
  }
}
