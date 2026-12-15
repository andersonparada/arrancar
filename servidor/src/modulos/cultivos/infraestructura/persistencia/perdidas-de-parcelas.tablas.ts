import { sql } from 'drizzle-orm';
import { check, foreignKey, index, numeric, primaryKey, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { parcelasDeCiclos } from './ciclos.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';
import { perdidas } from './perdidas.tablas.js';

/**
 * Las parcelas que afectó una pérdida, con la superficie de cada una en m² (`diseno-cultivos.md` §5.14). Copian la
 * localidad y el ciclo del padre con su llave compuesta (S-5). Solo se agregan.
 */
export const perdidasDeParcelas = esquemaCultivos.table(
  'perdidas_de_parcelas',
  {
    perdidaId: uuid().notNull(),
    parcelaId: uuid().notNull(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    localidadId: uuid().notNull(),
    cicloId: uuid().notNull(),
    superficieM2: numeric({ precision: 14, scale: 2 }).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({ name: 'perdidas_de_parcelas_pk', columns: [t.perdidaId, t.parcelaId] }),
    foreignKey({
      name: 'perdidas_de_parcelas_perdida_fk',
      columns: [t.perdidaId, t.empresaId, t.localidadId],
      foreignColumns: [perdidas.id, perdidas.empresaId, perdidas.localidadId],
    }),
    foreignKey({
      name: 'perdidas_de_parcelas_parcela_del_ciclo_fk',
      columns: [t.cicloId, t.parcelaId, t.empresaId],
      foreignColumns: [parcelasDeCiclos.cicloId, parcelasDeCiclos.parcelaId, parcelasDeCiclos.empresaId],
    }),
    check('perdidas_de_parcelas_superficie_valida', sql`${t.superficieM2} > 0`),
    index('perdidas_de_parcelas_parcela_idx').on(t.parcelaId),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);
