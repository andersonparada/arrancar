import { index, jsonb, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { deLaTransaccion, idPrimario, politicasDeSoloAgregar } from '../../../base-datos/columnas.js';
import { cuentas } from '../../../cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { empresas } from '../../../cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { AccionAuditada } from '../../aplicacion/auditoria.js';
import { esquemaCore } from './esquema-core.tablas.js';

/**
 * Bitácora de auditoría de la cuenta: borrados, inactivaciones, reactivaciones y
 * anulaciones. Solo se agrega y se lee (RLS no deja cambiarla ni borrarla). La
 * cuenta, la empresa y el usuario salen de la transacción.
 *
 * La llave hacia la cuenta es `restrict` a propósito: la única vía para borrar la
 * auditoría de una cuenta es el proceso de baja de cliente, que la borrará
 * explícitamente antes de borrar la cuenta. Nunca por un `cascade` accidental.
 * La llave a la empresa es `set null`: borrar una empresa conserva la evidencia.
 */
export const auditoria = esquemaCore.table(
  'auditoria',
  {
    id: idPrimario(),
    cuentaId: uuid()
      .notNull()
      .default(deLaTransaccion.cuenta())
      .references(() => cuentas.id, { onDelete: 'restrict' }),
    empresaId: uuid()
      .default(deLaTransaccion.empresa())
      .references(() => empresas.id, { onDelete: 'set null' }),
    usuarioId: uuid().default(deLaTransaccion.usuario()),
    recurso: text().notNull(),
    registroId: text().notNull(),
    accion: text().$type<AccionAuditada>().notNull(),
    motivo: text(),
    anterior: jsonb(),
    creadoEn: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('auditoria_registro_idx').on(t.recurso, t.registroId),
    index('auditoria_cuenta_fecha_idx').on(t.cuentaId, t.creadoEn),
    // La «Auditoría de Ventas» y las demás por módulo filtran empresa y recurso (A-12).
    index('auditoria_empresa_recurso_fecha_idx').on(t.empresaId, t.recurso, t.creadoEn),
    ...politicasDeSoloAgregar(),
  ],
);
