import { and, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { empresaUsuarios } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';

/** De esos usuarios, los que entran a la empresa. */
export async function queEntranALaEmpresa(empresaId: string, ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const filas = await transaccionEnCurso()
    .select({ id: empresaUsuarios.usuarioId })
    .from(empresaUsuarios)
    .where(and(eq(empresaUsuarios.empresaId, empresaId), inArray(empresaUsuarios.usuarioId, ids)));
  return filas.map(({ id }) => id);
}
