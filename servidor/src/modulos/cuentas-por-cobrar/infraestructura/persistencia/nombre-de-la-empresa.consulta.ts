import { eq, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';

export async function nombreDeLaEmpresaEnCurso(): Promise<string> {
  const [fila] = await transaccionEnCurso()
    .select({ nombre: empresas.nombre })
    .from(empresas)
    .where(eq(empresas.id, sql`${deLaTransaccion.empresa()}`));
  return fila!.nombre;
}
