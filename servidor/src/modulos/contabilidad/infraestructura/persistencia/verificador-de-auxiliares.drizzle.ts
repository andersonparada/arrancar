import { inArray } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { departamentos } from '../../../empresas/infraestructura/persistencia/departamentos.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { AuxiliaresDeLineas, VerificadorDeAuxiliares } from '../../aplicacion/puertos/puertos-de-partidas.js';

/**
 * Revisa que los terceros (de la cuenta), localidades y departamentos de las líneas existan y quien escribe los vea
 * (la seguridad de cada tabla lo decide). Las llaves foráneas lo vuelven a garantizar, pero no distinguen una
 * localidad que no existe de una que el usuario no ve.
 */
export class VerificadorDeAuxiliaresDrizzle implements VerificadorDeAuxiliares {
  async existentes(ids: AuxiliaresDeLineas): Promise<AuxiliaresDeLineas> {
    return {
      terceros: await this.de(terceros, terceros.id, ids.terceros),
      localidades: await this.de(localidades, localidades.id, ids.localidades),
      departamentos: await this.de(departamentos, departamentos.id, ids.departamentos),
    };
  }

  private async de(tabla: PgTable, columna: PgColumn, ids: string[]): Promise<string[]> {
    if (ids.length === 0) return [];
    const filas = await transaccionEnCurso().select({ id: columna }).from(tabla).where(inArray(columna, ids));
    return filas.map(({ id }) => String(id));
  }
}
