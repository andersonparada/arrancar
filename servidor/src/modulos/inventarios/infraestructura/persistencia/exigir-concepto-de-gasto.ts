import { eq } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { conceptosDeGasto } from '../../../libro-de-compras/infraestructura/persistencia/conceptos-de-gasto.tablas.js';
import { ConceptoDeGastoNoPermitido } from '../../dominio/errores.js';

/**
 * El concepto elegido para una salida a gasto debe existir en la empresa y no llevar el costo a inventario ni a
 * activo fijo (los mismos que deja fuera el selector de conceptos). Sin concepto no hay qué comprobar.
 * @throws RecursoNoEncontrado si no existe; ConceptoDeGastoNoPermitido si es de inventario o de activo fijo.
 */
export async function exigirConceptoDeGasto(id: string | null): Promise<void> {
  if (id === null) return;
  const [concepto] = await transaccionEnCurso()
    .select({ esInventario: conceptosDeGasto.esInventario, esActivoFijo: conceptosDeGasto.esActivoFijo })
    .from(conceptosDeGasto)
    .where(eq(conceptosDeGasto.id, id));
  if (!concepto) throw new RecursoNoEncontrado('El concepto de gasto');
  if (concepto.esInventario || concepto.esActivoFijo) throw new ConceptoDeGastoNoPermitido();
}
