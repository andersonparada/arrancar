import { and, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ClasesDeFormasActivas } from '../../aplicacion/puertos/puertos-de-cobros.js';
import { formasDeVenta } from './formas-de-venta.tablas.js';
import { SOLO_FORMAS_DEL_USUARIO } from './solo-formas-del-usuario.js';

/** La seguridad por empresa (RLS) limita las filas. */
export class ClasesDeFormasDrizzle implements ClasesDeFormasActivas {
  async clases(): Promise<Array<'formal' | 'control'>> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ clase: formasDeVenta.clase })
      .from(formasDeVenta)
      .where(and(eq(formasDeVenta.activa, true), SOLO_FORMAS_DEL_USUARIO));
    return filas.map(({ clase }) => clase);
  }
}
