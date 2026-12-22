import { inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { LectorDeDepartamentosDeLocalidades } from '../../aplicacion/puertos/puertos-de-descuentos-del-finiquito.js';

/** El código de departamento de cada localidad de la empresa. */
export class DepartamentosDeLocalidadesDrizzle implements LectorDeDepartamentosDeLocalidades {
  async codigos(localidadIds: readonly string[]): Promise<Map<string, string | null>> {
    if (localidadIds.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({ id: localidades.id, departamentoCodigo: localidades.departamentoCodigo })
      .from(localidades)
      .where(inArray(localidades.id, [...localidadIds]));
    return new Map(filas.map((fila) => [fila.id, fila.departamentoCodigo]));
  }
}
