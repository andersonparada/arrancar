import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, index, numeric, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { ConstanciaDeEntrega } from '../../dominio/pagos/datos-de-pago.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { pagos } from './pagos.tablas.js';
import { recibos } from './recibos.tablas.js';

/**
 * Cada recibo dentro de un pago (`docs/modulos/diseno-planilla.md` §5.19): su monto es el neto del recibo (disparador,
 * S16) y un recibo tiene a lo sumo un pago vigente. La localidad y el grupo se copian del recibo para el alcance (S4).
 * En el efectivo de un retiro, el custodio marca la entrega con la constancia de la persona: firma o huella (D22-17).
 */
export const pagosDeRecibos = esquemaPlanilla.table(
  'pagos_de_recibos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    pagoId: uuid().notNull(),
    reciboId: uuid().notNull(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    vigente: boolean().notNull().default(true),
    entregadoEn: timestamp({ withTimezone: true }),
    entregadoPor: uuid().references(() => usuarios.id),
    constancia: text().$type<ConstanciaDeEntrega>(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'pagos_de_recibos_pago_fk',
      columns: [t.pagoId, t.empresaId],
      foreignColumns: [pagos.id, pagos.empresaId],
    }),
    foreignKey({
      name: 'pagos_de_recibos_recibo_fk',
      columns: [t.reciboId, t.localidadId, t.grupoDePagoId, t.empresaId],
      foreignColumns: [recibos.id, recibos.localidadId, recibos.grupoDePagoId, recibos.empresaId],
    }),
    uniqueIndex('pagos_de_recibos_vigente_unico')
      .on(t.reciboId)
      .where(sql`${t.vigente}`),
    index('pagos_de_recibos_pago_idx').on(t.pagoId),
    check('pagos_de_recibos_monto_positivo', sql`${t.monto} > 0`),
    check('pagos_de_recibos_constancia_valida', sql`${t.constancia} is null or ${t.constancia} in ('firma', 'huella')`),
    check(
      'pagos_de_recibos_entrega_completa',
      sql`(${t.entregadoEn} is null) = (${t.constancia} is null) and (${t.entregadoEn} is null) = (${t.entregadoPor} is null)`,
    ),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcance(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);
