import { inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { condicionesDeProveedor } from './condiciones-de-proveedor.tablas.js';

/** El plazo de crédito puesto a cada proveedor; quien no tiene condiciones no sale. */
export async function plazosDeProveedores(proveedorIds: string[]): Promise<Record<string, number | null>> {
  if (proveedorIds.length === 0) return {};
  const filas = await transaccionEnCurso()
    .select({ id: condicionesDeProveedor.proveedorId, dias: condicionesDeProveedor.diasDeCredito })
    .from(condicionesDeProveedor)
    .where(inArray(condicionesDeProveedor.proveedorId, proveedorIds));
  return Object.fromEntries(filas.map((fila) => [fila.id, fila.dias]));
}
