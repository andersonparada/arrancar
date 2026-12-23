import { eq, sql } from 'drizzle-orm';
import { RecursoDuplicado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { ClaveConOtroContenido } from '../../aplicacion/errores-de-operacion.js';
import type { RegistroDeOperaciones } from '../../aplicacion/puertos/registro-de-operaciones.js';
import { operacionesIdempotentes } from './operaciones-idempotentes.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): cada empresa ve solo sus claves. */
export class RegistroDeOperacionesDrizzle implements RegistroDeOperaciones {
  /** Dos envíos a la vez con la misma clave van uno tras otro: el segundo recibe la respuesta del primero. */
  async buscar(clave: string, operacion: string, resumen?: string): Promise<unknown> {
    await transaccionEnCurso().execute(sql`
      select pg_advisory_xact_lock(hashtextextended(current_setting('app.empresa_id') || ${clave}, 0))`);
    const [fila] = await transaccionEnCurso()
      .select({
        operacion: operacionesIdempotentes.operacion,
        resultado: operacionesIdempotentes.resultado,
        resumen: operacionesIdempotentes.resumen,
      })
      .from(operacionesIdempotentes)
      .where(eq(operacionesIdempotentes.clave, clave));
    if (!fila) return null;
    if (fila.operacion !== operacion)
      throw new RecursoDuplicado('La clave de idempotencia ya se usó en otra operación o por otro usuario.');
    if (fila.resumen !== null && resumen !== undefined && fila.resumen !== resumen) throw new ClaveConOtroContenido();
    return fila.resultado;
  }

  async guardar(empresaId: string, entrada: Parameters<RegistroDeOperaciones['guardar']>[1]): Promise<void> {
    await transaccionEnCurso()
      .insert(operacionesIdempotentes)
      .values({ ...entrada, empresaId });
  }
}
