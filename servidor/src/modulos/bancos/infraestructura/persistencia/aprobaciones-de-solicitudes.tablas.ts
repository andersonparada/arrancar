import { foreignKey, primaryKey, timestamp, uuid } from 'drizzle-orm/pg-core';
import { politicasDeSoloAgregarPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { esquemaBancos } from './esquema.tablas.js';
import { solicitudes } from './solicitudes.tablas.js';

/**
 * Quién aprobó cada solicitud. Solo crece (sin cambio ni borrado para la aplicación) y la misma persona no aprueba
 * dos veces la misma solicitud; que el aprobador no sea el solicitante lo cuida el dominio.
 */
export const aprobacionesDeSolicitudes = esquemaBancos.table(
  'aprobaciones_de_solicitudes',
  {
    solicitudId: uuid().notNull(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    /** Quien aprobó; sin llave, como `autorizado_por` en el resto del sistema. */
    usuarioId: uuid().notNull(),
    aprobadaEn: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: 'aprobaciones_de_solicitudes_pkey', columns: [t.solicitudId, t.usuarioId] }),
    foreignKey({
      name: 'aprobaciones_de_la_solicitud_de_la_empresa_fk',
      columns: [t.solicitudId, t.empresaId],
      foreignColumns: [solicitudes.id, solicitudes.empresaId],
    }),
    ...politicasDeSoloAgregarPorEmpresa(),
  ],
);
