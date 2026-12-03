import { sql } from 'drizzle-orm';
import { check, foreignKey, index, numeric, unique, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { cobros } from './cobros.tablas.js';
import { depositosDeEfectivo } from './depositos-de-efectivo.tablas.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

/**
 * Los recibos que cubrió cada depósito de efectivo: la liga **histórica**, que sobrevive a la anulación del depósito
 * (`cobros.deposito_de_efectivo_id` solo dice dónde está hoy el recibo y queda nulo al anular). Con ella el depósito
 * anulado sigue mostrando qué recibos cubría y el corte «Efectivo sin depositar» a una fecha intermedia cuenta bien: un
 * recibo está depositado a la fecha `f` si algún depósito suyo es de esa fecha o antes y no estaba anulado a `f`.
 * Solo se agrega; el monto es el del recibo al depositarlo.
 */
export const depositosDeEfectivoRecibos = esquemaCuentasPorCobrar.table(
  'depositos_de_efectivo_recibos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    depositoId: uuid().notNull(),
    cobroId: uuid().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'depositos_de_efectivo_recibos_deposito_fk',
      columns: [t.depositoId, t.empresaId],
      foreignColumns: [depositosDeEfectivo.id, depositosDeEfectivo.empresaId],
    }),
    foreignKey({
      name: 'depositos_de_efectivo_recibos_cobro_fk',
      columns: [t.cobroId, t.empresaId],
      foreignColumns: [cobros.id, cobros.empresaId],
    }),
    unique('depositos_de_efectivo_recibos_unico').on(t.depositoId, t.cobroId),
    index('depositos_de_efectivo_recibos_cobro_idx').on(t.cobroId),
    check('depositos_de_efectivo_recibos_monto_positivo', sql`${t.monto} > 0`),
    politicaPorEmpresa(),
  ],
);
