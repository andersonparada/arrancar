import { and, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ReferenciasDeCargos, RubroPorOmision } from '../../aplicacion/puertos/cargos-de-depreciacion.js';
import { ReferenciasDeAsignacionesDrizzle } from './referencias-de-asignaciones.drizzle.js';
import { rubros } from './rubros.tablas.js';

/** Lo que un cargo comprueba de otros registros, buscado por la RLS de la empresa. */
export class ReferenciasDeCargosDrizzle extends ReferenciasDeAsignacionesDrizzle implements ReferenciasDeCargos {
  async rubroPorNombre(nombre: string): Promise<RubroPorOmision | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: rubros.id, nombre: rubros.nombre })
      .from(rubros)
      .where(and(eq(rubros.nombre, nombre), eq(rubros.activo, true)))
      .limit(1);
    return fila ?? null;
  }
}
