import { eq } from 'drizzle-orm';
import { RecursoDuplicado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RegistroDeOperaciones } from '../../aplicacion/puertos/registro-de-operaciones.js';
import { operacionesIdempotentes } from './operaciones-idempotentes.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): cada empresa ve solo sus claves. */
export class RegistroDeOperacionesDrizzle implements RegistroDeOperaciones {
  async buscar(clave: string, operacion: string): Promise<unknown> {
    const [fila] = await transaccionEnCurso()
      .select({ operacion: operacionesIdempotentes.operacion, resultado: operacionesIdempotentes.resultado })
      .from(operacionesIdempotentes)
      .where(eq(operacionesIdempotentes.clave, clave));
    if (!fila) return null;
    if (fila.operacion !== operacion)
      throw new RecursoDuplicado('La clave de idempotencia ya se usó en otra operación o por otro usuario.');
    return fila.resultado;
  }

  async guardar(empresaId: string, entrada: { clave: string; operacion: string; resultado: unknown }): Promise<void> {
    await transaccionEnCurso()
      .insert(operacionesIdempotentes)
      .values({ ...entrada, empresaId });
  }
}
