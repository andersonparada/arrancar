import { sql } from 'drizzle-orm';
import { check, foreignKey, index, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import {
  DECISIONES_DE_NOTA_RECHAZADA,
  ORIGENES_DE_NOTA_RECHAZADA,
  type DecisionDeNotaRechazada,
  type OrigenDeNotaRechazada,
} from '../../dominio/nota-rechazada-por-la-sat.js';
import { certificacionesFel } from './certificaciones-fel.tablas.js';
import { lista } from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

/**
 * La nota que la SAT rechazó después de certificada y lo que se decidió (FEL-C18B). Sin RLS por caja: la anota quien
 * marca el rechazo, que puede no tener la caja; se lee siempre desde la venta, que sí la exige.
 */
export const notasRechazadasPorLaSat = esquemaCuentasPorCobrar.table(
  'notas_rechazadas_por_la_sat',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    origen: text().$type<OrigenDeNotaRechazada>().notNull(),
    origenId: uuid().notNull(),
    tipoDte: text().notNull(),
    solicitudId: uuid().notNull(),
    certificacionId: uuid().notNull(),
    documentoDeLibroId: uuid().notNull(),
    /** Cuándo dejó de rebajar el IVA; nulo en las de débito y en las de un mes declarado sin confirmar. */
    sinRebajarEn: timestamp({ withTimezone: true }),
    decision: text().$type<DecisionDeNotaRechazada>(),
    motivo: text(),
    decididaPor: uuid(),
    decididaEn: timestamp({ withTimezone: true }),
    /** La autorización de la segunda persona, si la decisión la pidió. */
    autorizadorId: uuid(),
    nuevaSolicitudId: uuid(),
    nuevaCertificacionId: uuid(),
    /** Por qué el certificador rechazó la última que se pidió de nuevo. */
    errorDeLaNueva: text(),
    /** Lo que hay que revisar a mano al dejar de rebajar (retenciones, mes declarado): quien decide lo ve. */
    avisos: text()
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('notas_rechazadas_solicitud_unica').on(t.empresaId, t.solicitudId),
    foreignKey({
      name: 'notas_rechazadas_certificacion_fk',
      columns: [t.certificacionId, t.empresaId],
      foreignColumns: [certificacionesFel.id, certificacionesFel.empresaId],
    }),
    foreignKey({
      name: 'notas_rechazadas_nueva_certificacion_fk',
      columns: [t.nuevaCertificacionId, t.empresaId],
      foreignColumns: [certificacionesFel.id, certificacionesFel.empresaId],
    }),
    check('notas_rechazadas_origen_valido', sql`${t.origen} in (${lista(ORIGENES_DE_NOTA_RECHAZADA)})`),
    check(
      'notas_rechazadas_decision_valida',
      sql`${t.decision} is null or ${t.decision} in (${lista(DECISIONES_DE_NOTA_RECHAZADA)})`,
    ),
    check(
      'notas_rechazadas_decision_con_motivo',
      sql`num_nonnulls(${t.decision}, ${t.motivo}, ${t.decididaEn}) in (0, 3)`,
    ),
    index('notas_rechazadas_origen_idx').on(t.empresaId, t.origenId),
    politicaPorEmpresa(),
  ],
);
