import { sql } from 'drizzle-orm';
import { check, foreignKey, index, numeric, unique, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { ciclos } from './ciclos.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  cicloId: uuid().notNull(),
  localidadId: uuid().notNull(),
  articuloId: uuid().notNull(),
  /** En la unidad base del artículo del coproducto. */
  cantidad: numeric({ precision: 14, scale: 4 }).notNull(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'producciones_esperadas_ciclo_fk',
    columns: [t.cicloId, t.empresaId, t.localidadId],
    foreignColumns: [ciclos.id, ciclos.empresaId, ciclos.localidadId],
  }),
  foreignKey({
    name: 'producciones_esperadas_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
];

/**
 * Lo que el ciclo espera cosechar de cada coproducto, en la unidad base de su artículo (`diseno-cultivos.md` §3.6,
 * respuesta del 2026-12-14, CU-7, punto 4). Cuenta en equivalentes del principal para repartir el costo de la cosecha.
 */
export const produccionesEsperadas = esquemaCultivos.table('producciones_esperadas', columnas, (t) => [
  ...llaves(t),
  unique('producciones_esperadas_unica').on(t.cicloId, t.articuloId),
  check('producciones_esperadas_cantidad_valida', sql`${t.cantidad} > 0`),
  index('producciones_esperadas_articulo_idx').on(t.articuloId),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);
