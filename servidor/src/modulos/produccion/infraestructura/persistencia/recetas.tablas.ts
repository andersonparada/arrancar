import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  text,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import type { Rinde, SeHace } from '../../dominio/receta.js';
import { esquemaProduccion } from './esquema.tablas.js';

type Columnas = Record<
  'id' | 'empresaId' | 'articuloId' | 'rinde' | 'nombre' | 'seHace' | 'copiadaDeId' | 'activa',
  AnyPgColumn
>;

const llavesEIndices = (t: Columnas) => [
  foreignKey({
    name: 'recetas_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
  foreignKey({
    name: 'recetas_copiada_de_fk',
    columns: [t.copiadaDeId, t.empresaId],
    foreignColumns: [t.id, t.empresaId],
  }),
  unique('recetas_id_empresa_unico').on(t.id, t.empresaId),
  uniqueIndex('recetas_articulo_activo_unico')
    .on(t.empresaId, t.articuloId)
    .where(sql`${t.activa}`),
  uniqueIndex('recetas_nombre_activo_unico')
    .on(t.empresaId, nombreNormalizado(t.nombre))
    .where(sql`${t.activa}`),
  index('recetas_articulo_idx').on(t.articuloId),
  index('recetas_copiada_de_idx')
    .on(t.copiadaDeId)
    .where(sql`${t.copiadaDeId} is not null`),
];

const reglas = (t: Columnas) => [
  check('recetas_nombre_largo', sql`char_length(btrim(${t.nombre})) between 1 and 120`),
  check('recetas_se_hace', sql`${t.seHace} in ('por_lote', 'al_vender')`),
  check('recetas_rinde', sql`${t.rinde} in ('un_producto', 'varios')`),
  check('recetas_producto_segun_lo_que_rinde', sql`(${t.rinde} = 'un_producto') = (${t.articuloId} is not null)`),
  check('recetas_varios_solo_por_lote', sql`${t.rinde} = 'un_producto' or ${t.seHace} = 'por_lote'`),
];

/** Qué se hace aquí y cuándo (`PRODUCCION.md` §6.1). Solo una receta activa por artículo y por nombre. */
export const recetas = esquemaProduccion.table(
  'recetas',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    /** Nulo cuando da varios productos: van en `productos_de_version`. */
    articuloId: uuid(),
    rinde: text().$type<Rinde>().notNull().default('un_producto'),
    nombre: text().notNull(),
    seHace: text().$type<SeHace>().notNull(),
    /** La receta que reemplazó al cambiar la forma de hacerlo. */
    copiadaDeId: uuid(),
    activa: boolean().default(true).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...llavesEIndices(t), ...reglas(t), politicaPorEmpresa()],
);
