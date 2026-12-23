import { and, asc, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { OpcionDeReferencia } from '../../../core/intercambio/aplicacion/columnas.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';

/** Los clientes activos de la cuenta para la columna «Cliente» del Excel: por nombre o por NIT (RLS por cuenta). */
export class OpcionesDeClientesDrizzle {
  async listar(): Promise<OpcionDeReferencia[]> {
    const filas = await transaccionEnCurso()
      .select({ id: clientes.id, nombre: terceros.nombreMostrar, nit: terceros.nit })
      .from(clientes)
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .where(and(eq(clientes.activo, true), eq(terceros.activo, true)))
      .orderBy(asc(terceros.nombreMostrar));
    return filas.map(({ id, nombre, nit }) => ({ id, nombre, ...(nit && nit !== 'CF' ? { codigo: nit } : {}) }));
  }
}
