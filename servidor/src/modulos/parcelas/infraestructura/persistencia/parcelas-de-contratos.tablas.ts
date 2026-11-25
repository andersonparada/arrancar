import { sql } from 'drizzle-orm';
import { check, foreignKey, index, numeric, primaryKey, uuid } from 'drizzle-orm/pg-core';
import { autoria, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { contratos } from './contratos.tablas.js';
import { esquemaParcelas } from './esquema.tablas.js';
import { parcelas } from './parcelas.tablas.js';

/**
 * Qué parcelas cubre cada contrato y, si cubre solo una parte, cuántos m². Las dos llaves llevan la localidad: la
 * parcela es de la localidad del contrato por llave. Al quitar el contrato se quitan sus filas; la parcela es
 * `no action`: una parcela con contratos no se elimina.
 */
export const parcelasDeContratos = esquemaParcelas.table(
  'parcelas_de_contratos',
  {
    contratoId: uuid().notNull(),
    parcelaId: uuid().notNull(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    localidadId: uuid().notNull(),
    superficieM2: numeric('superficie_m2', { precision: 14, scale: 2 }),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({ name: 'parcelas_de_contratos_pk', columns: [t.contratoId, t.parcelaId] }),
    foreignKey({
      name: 'parcelas_de_contratos_contrato_fk',
      columns: [t.contratoId, t.empresaId, t.localidadId],
      foreignColumns: [contratos.id, contratos.empresaId, contratos.localidadId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'parcelas_de_contratos_parcela_fk',
      columns: [t.parcelaId, t.empresaId, t.localidadId],
      foreignColumns: [parcelas.id, parcelas.empresaId, parcelas.localidadId],
    }),
    index('parcelas_de_contratos_parcela_idx').on(t.parcelaId),
    check('parcelas_de_contratos_superficie_valida', sql`${t.superficieM2} is null or ${t.superficieM2} > 0`),
    politicaPorEmpresa(),
  ],
);
