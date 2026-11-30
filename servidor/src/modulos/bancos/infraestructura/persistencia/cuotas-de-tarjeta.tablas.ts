import { sql } from 'drizzle-orm';
import { check, foreignKey, index, numeric, smallint, unique, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { conciliaciones } from './conciliaciones.tablas.js';
import { esquemaBancos } from './esquema.tablas.js';
import { movimientos } from './movimientos.tablas.js';

/**
 * Las cuotas de una compra con tarjeta: el cargo (nota de débito por el total) se reparte en cuotas y cada una se
 * marca en la conciliación del corte en que el emisor la facturó. Que la suma sea el monto del cargo lo cuida el dominio.
 */
export const cuotasDeTarjeta = esquemaBancos.table(
  'cuotas_de_tarjeta',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    movimientoId: uuid().notNull(),
    numero: smallint().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    /** La conciliación del corte en que el emisor la facturó; nula mientras esté pendiente. */
    conciliacionId: uuid().references((): AnyPgColumn => conciliaciones.id),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('cuotas_de_tarjeta_numero_unico').on(t.movimientoId, t.numero),
    index('cuotas_de_tarjeta_conciliacion_idx').on(t.conciliacionId),
    foreignKey({
      name: 'cuotas_de_tarjeta_movimiento_de_la_empresa_fk',
      columns: [t.movimientoId, t.empresaId],
      foreignColumns: [movimientos.id, movimientos.empresaId],
    }).onDelete('cascade'),
    check('cuotas_de_tarjeta_numero_valido', sql`${t.numero} between 1 and 60`),
    check('cuotas_de_tarjeta_monto_positivo', sql`${t.monto} > 0`),
    politicaPorEmpresa(),
  ],
);
