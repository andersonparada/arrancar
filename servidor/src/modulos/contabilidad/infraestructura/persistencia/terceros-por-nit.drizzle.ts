import { asc, isNotNull, and, ne } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { NIT_CONSUMIDOR_FINAL, terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { ConsultasDeTercerosPorNit } from '../../aplicacion/puertos/puertos-de-apertura.js';

/** Los terceros son de la cuenta (RLS por cuenta, la de la empresa activa); «CF» se repite y no identifica a nadie. */
export class TercerosPorNitDrizzle implements ConsultasDeTercerosPorNit {
  async listar(): Promise<Array<{ id: string; nit: string }>> {
    const filas = await transaccionEnCurso()
      .select({ id: terceros.id, nit: terceros.nit })
      .from(terceros)
      .where(and(isNotNull(terceros.nit), ne(terceros.nit, NIT_CONSUMIDOR_FINAL)))
      .orderBy(asc(terceros.nit));
    return filas.flatMap(({ id, nit }) => (nit === null ? [] : [{ id, nit }]));
  }
}
