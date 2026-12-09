import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  numeric,
  text,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { cultivos } from './cultivos.tablas.js';
import { destinos } from './destinos.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';

const SIN_DESTINO = sql`'00000000-0000-0000-0000-000000000000'::uuid`;

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  cultivoId: uuid().notNull(),
  articuloId: uuid().notNull(),
  destinoId: uuid(),
  papel: text().$type<'principal' | 'coproducto' | 'subproducto'>().notNull(),
  precioDeReferencia: numeric({ precision: 15, scale: 6 }),
  costosDeVentaEstimados: numeric({ precision: 5, scale: 2 }),
  cuentaEnProduccion: boolean().default(false).notNull(),
  mermaNormalPct: numeric({ precision: 5, scale: 2 }),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

/** Llaves compuestas con la empresa: no se puede elegir el cultivo, artículo o destino de otra. */
const llaves = (t: Columnas) => [
  foreignKey({
    name: 'productos_de_cultivo_cultivo_fk',
    columns: [t.cultivoId, t.empresaId],
    foreignColumns: [cultivos.id, cultivos.empresaId],
  }).onDelete('cascade'),
  foreignKey({
    name: 'productos_de_cultivo_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
  foreignKey({
    name: 'productos_de_cultivo_destino_fk',
    columns: [t.destinoId, t.empresaId],
    foreignColumns: [destinos.id, destinos.empresaId],
  }),
];

/** Un artículo no se repite en el mismo destino y hay un solo principal por destino (el nulo cuenta como uno más). */
const unicosEIndices = (t: Columnas) => [
  uniqueIndex('productos_de_cultivo_unico').on(
    t.cultivoId,
    t.articuloId,
    sql`coalesce(${t.destinoId}, ${SIN_DESTINO})`,
  ),
  uniqueIndex('productos_de_cultivo_un_principal')
    .on(t.cultivoId, sql`coalesce(${t.destinoId}, ${SIN_DESTINO})`)
    .where(sql`${t.papel} = 'principal'`),
  index('productos_de_cultivo_articulo_idx').on(t.articuloId),
  index('productos_de_cultivo_destino_idx')
    .on(t.destinoId)
    .where(sql`${t.destinoId} is not null`),
];

const reglas = (t: Columnas) => [
  check('productos_de_cultivo_papel_valido', sql`${t.papel} in ('principal', 'coproducto', 'subproducto')`),
  check(
    'productos_de_cultivo_precio_valido',
    sql`(${t.precioDeReferencia} is null or ${t.precioDeReferencia} > 0) and (${t.papel} = 'principal' or ${t.precioDeReferencia} is not null)`,
  ),
  check(
    'productos_de_cultivo_porcentajes_validos',
    sql`${t.costosDeVentaEstimados} between 0 and 100 and ${t.mermaNormalPct} between 0 and 90`,
  ),
  check('productos_de_cultivo_principal_cuenta', sql`${t.papel} <> 'principal' or ${t.cuentaEnProduccion}`),
  check('productos_de_cultivo_subproducto_no_cuenta', sql`${t.papel} <> 'subproducto' or not ${t.cuentaEnProduccion}`),
];

/** Los productos de cada cultivo y de cada destino (`diseno-cultivos.md` §5.3 y §22.3). */
export const productosDeCultivo = esquemaCultivos.table('productos_de_cultivo', columnas, (t) => [
  ...llaves(t),
  ...unicosEIndices(t),
  ...reglas(t),
  politicaPorEmpresa(),
]);
