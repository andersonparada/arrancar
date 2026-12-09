import { foreignKey, index, primaryKey, uuid } from 'drizzle-orm/pg-core';
import { politicasDeTablaDeAccesos } from '../../../core/base-datos/alcance.js';
import { autoria, marcasDeTiempo } from '../../../core/base-datos/columnas.js';
import { empresaUsuarios, empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';

export { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';

/**
 * Qué grupos de pago tiene asignados cada usuario de la empresa. Al quitar al usuario de la empresa o borrar el grupo,
 * sus accesos se borran solos. `creado_por` es quien asignó.
 *
 * Regla: esta tabla nunca lleva una política de `select` con subconsulta (recursión de políticas).
 */
export const accesosAGruposDePago = esquemaPlanilla.table(
  'accesos_a_grupos_de_pago',
  {
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    usuarioId: uuid().notNull(),
    grupoDePagoId: uuid().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({ columns: [t.empresaId, t.usuarioId, t.grupoDePagoId] }),
    foreignKey({
      name: 'accesos_a_grupos_de_pago_grupo_fk',
      columns: [t.grupoDePagoId, t.empresaId],
      foreignColumns: [gruposDePago.id, gruposDePago.empresaId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'accesos_a_grupos_de_pago_miembro_fk',
      columns: [t.empresaId, t.usuarioId],
      foreignColumns: [empresaUsuarios.empresaId, empresaUsuarios.usuarioId],
    }).onDelete('cascade'),
    index('accesos_a_grupos_de_pago_grupo_idx').on(t.grupoDePagoId),
    ...politicasDeTablaDeAccesos(ALCANCE_DE_GRUPOS),
  ],
);
