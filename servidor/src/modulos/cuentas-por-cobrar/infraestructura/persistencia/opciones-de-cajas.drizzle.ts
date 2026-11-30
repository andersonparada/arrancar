import { asc, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { bodegas } from '../../../inventarios/infraestructura/persistencia/bodegas.tablas.js';

/** Una localidad o bodega que se puede elegir para una caja. */
export interface OpcionParaCaja {
  id: string;
  nombre: string;
}

/**
 * Las localidades activas que el usuario ve, para elegirlas al importar cajas desde Excel (lectura de la tabla del
 * módulo esencial Empresas). La seguridad por filas oculta las de otras empresas y las que el usuario no tiene.
 */
export class LocalidadesParaCajasDrizzle {
  listar(): Promise<OpcionParaCaja[]> {
    return transaccionEnCurso()
      .select({ id: localidades.id, nombre: localidades.nombre })
      .from(localidades)
      .where(eq(localidades.activo, true))
      .orderBy(asc(localidades.nombre));
  }
}

/**
 * Las bodegas activas que el usuario ve (lectura de la tabla de Inventarios, que puede estar apagado: entonces no hay
 * ninguna que elegir).
 */
export class BodegasParaCajasDrizzle {
  listar(): Promise<OpcionParaCaja[]> {
    return transaccionEnCurso()
      .select({ id: bodegas.id, nombre: bodegas.nombre })
      .from(bodegas)
      .where(eq(bodegas.activo, true))
      .orderBy(asc(bodegas.nombre));
  }
}
