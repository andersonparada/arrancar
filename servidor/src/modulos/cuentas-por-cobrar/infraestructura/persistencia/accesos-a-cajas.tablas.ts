import { foreignKey, index, primaryKey, uuid } from 'drizzle-orm/pg-core';
import { politicasDeTablaDeAccesos } from '../../../core/base-datos/alcance.js';
import { autoria, marcasDeTiempo } from '../../../core/base-datos/columnas.js';
import { empresaUsuarios, empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_CAJAS } from './alcance-de-cajas.js';
import { cajas } from './cajas.tablas.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

/**
 * Qué cajas tiene asignadas cada usuario de la empresa. Al quitar al usuario de la empresa o borrar la caja, sus
 * accesos se borran solos. `creado_por` es quien asignó. Dar acceso a la caja no da acceso a su bodega.
 *
 * Regla: esta tabla nunca lleva una política de `select` con subconsulta (recursión de políticas).
 */
export const accesosACajas = esquemaCuentasPorCobrar.table(
  'accesos_a_cajas',
  {
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    usuarioId: uuid().notNull(),
    cajaId: uuid().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({ columns: [t.empresaId, t.usuarioId, t.cajaId] }),
    foreignKey({
      name: 'accesos_a_cajas_caja_fk',
      columns: [t.cajaId, t.empresaId],
      foreignColumns: [cajas.id, cajas.empresaId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'accesos_a_cajas_miembro_fk',
      columns: [t.empresaId, t.usuarioId],
      foreignColumns: [empresaUsuarios.empresaId, empresaUsuarios.usuarioId],
    }).onDelete('cascade'),
    index('accesos_a_cajas_caja_idx').on(t.cajaId),
    ...politicasDeTablaDeAccesos(ALCANCE_DE_CAJAS),
  ],
);
