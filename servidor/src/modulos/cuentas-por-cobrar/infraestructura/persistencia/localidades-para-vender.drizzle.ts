import { asc, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { LocalidadesParaVender } from '../../aplicacion/casos-uso/ventas/obtener-datos-del-mostrador.js';

/** Las localidades activas que el usuario ve (RLS por empresa y por alcance), por nombre. */
export class LocalidadesParaVenderDrizzle implements LocalidadesParaVender {
  activas() {
    return transaccionEnCurso()
      .select({ id: localidades.id, nombre: localidades.nombre })
      .from(localidades)
      .where(eq(localidades.activo, true))
      .orderBy(asc(localidades.nombre));
  }
}
