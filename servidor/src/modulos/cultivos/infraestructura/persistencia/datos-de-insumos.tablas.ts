import { sql } from 'drizzle-orm';
import { check, foreignKey, integer, numeric, primaryKey, text, uuid } from 'drizzle-orm/pg-core';
import { autoria, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';

/** Datos agronómicos de un insumo, uno por artículo (`diseno-cultivos.md` §5.5): carencia, registro y dosis. */
export const datosDeInsumos = esquemaCultivos.table(
  'datos_de_insumos',
  {
    articuloId: uuid().notNull(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    ingredienteActivo: text(),
    registro: text(),
    diasDeCarencia: integer(),
    diasDeReingreso: integer(),
    categoriaToxicologica: text().$type<'ia' | 'ib' | 'ii' | 'iii' | 'iv' | 'u'>(),
    dosisPorHectarea: numeric({ precision: 14, scale: 4 }),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({ name: 'datos_de_insumos_pk', columns: [t.articuloId, t.empresaId] }),
    foreignKey({
      name: 'datos_de_insumos_articulo_fk',
      columns: [t.articuloId, t.empresaId],
      foreignColumns: [articulos.id, articulos.empresaId],
    }),
    check('datos_de_insumos_carencia_valida', sql`${t.diasDeCarencia} between 0 and 365`),
    check('datos_de_insumos_reingreso_valido', sql`${t.diasDeReingreso} between 0 and 30`),
    check(
      'datos_de_insumos_toxicologica_valida',
      sql`${t.categoriaToxicologica} in ('ia', 'ib', 'ii', 'iii', 'iv', 'u')`,
    ),
    check('datos_de_insumos_dosis_valida', sql`${t.dosisPorHectarea} is null or ${t.dosisPorHectarea} > 0`),
    politicaPorEmpresa(),
  ],
);
