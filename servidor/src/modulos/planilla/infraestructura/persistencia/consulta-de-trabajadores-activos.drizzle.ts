import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultaDeTrabajadoresActivos } from '../../aplicacion/casos-uso/datos-patronales/obtener-datos-patronales.js';
import { trabajadores } from './trabajadores.tablas.js';

/** Los trabajadores que el usuario ve (la seguridad por localidad y grupo de pago también rige aquí). */
export class ConsultaDeTrabajadoresActivosDrizzle implements ConsultaDeTrabajadoresActivos {
  async hayActivos(): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: trabajadores.id })
      .from(trabajadores)
      .where(eq(trabajadores.activo, true))
      .limit(1);
    return filas.length > 0;
  }
}
