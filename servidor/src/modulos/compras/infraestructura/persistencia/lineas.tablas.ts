import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  numeric,
  smallint,
  text,
  unique,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { enSql } from '../../../core/base-datos/restricciones.js';
import { TRATAMIENTOS_DE_IVA, type TratamientoDeIva } from '../../../core/compartido/dominio/iva-estimado-de-compra.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import { combustibles } from '../../../libro-de-compras/infraestructura/persistencia/combustibles.tablas.js';
import { conceptosDeGasto } from '../../../libro-de-compras/infraestructura/persistencia/conceptos-de-gasto.tablas.js';
import {
  DESTINOS_DEL_COSTO,
  LARGO_DE_LA_DESCRIPCION,
  TIPOS_DE_LINEA,
  type DestinoDelCosto,
  type TipoDeLinea,
} from '../../dominio/linea-de-orden.js';
import { LARGO_DEL_MOTIVO } from '../../dominio/reglas-de-la-orden.js';
import { esquemaCompras } from './esquema.tablas.js';
import { ordenes } from './ordenes.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  ordenId: uuid().notNull(),
  numero: smallint().notNull(),
  tipo: text().$type<TipoDeLinea>().notNull(),
  destinoDelCosto: text().$type<DestinoDelCosto>().notNull(),
  conceptoId: uuid().notNull(),
  descripcion: text().notNull(),
  articuloId: uuid(),
  unidadId: uuid(),
  combustibleId: uuid(),
  galones: numeric({ precision: 14, scale: 3 }),
  cantidad: numeric({ precision: 14, scale: 4 }).notNull(),
  precioUnitario: numeric({ precision: 15, scale: 6 }),
  montoEstimado: numeric({ precision: 14, scale: 2 }),
  total: numeric({ precision: 14, scale: 2 }).notNull(),
  precioConIva: boolean().notNull(),
  exento: boolean().notNull().default(false),
  tratamientoDeIva: text().$type<TratamientoDeIva>().notNull(),
  costo: numeric({ precision: 14, scale: 2 }).notNull(),
  cantidadCerrada: numeric({ precision: 14, scale: 4 }).notNull().default('0'),
  motivoDeCierre: text(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const reglas = (t: Columnas) => [
  check('lineas_de_ordenes_tipo', sql`${t.tipo} in (${enSql(TIPOS_DE_LINEA)})`),
  check('lineas_de_ordenes_destino', sql`${t.destinoDelCosto} in (${enSql(DESTINOS_DEL_COSTO)})`),
  check('lineas_de_ordenes_tratamiento', sql`${t.tratamientoDeIva} in (${enSql(TRATAMIENTOS_DE_IVA)})`),
  check(
    'lineas_de_ordenes_servicio_sin_bodega',
    sql`${t.tipo} <> 'servicio' or (${t.destinoDelCosto} <> 'inventario' and ${t.articuloId} is null and ${t.combustibleId} is null)`,
  ),
  check('lineas_de_ordenes_combustible_completo', sql`(${t.combustibleId} is null) = (${t.galones} is null)`),
  check('lineas_de_ordenes_cantidad', sql`${t.cantidad} > 0`),
  check('lineas_de_ordenes_cerrada', sql`${t.cantidadCerrada} >= 0 and ${t.cantidadCerrada} <= ${t.cantidad}`),
  check('lineas_de_ordenes_un_precio', sql`${t.precioUnitario} is null or ${t.montoEstimado} is null`),
  check('lineas_de_ordenes_montos', sql`${t.total} >= 0 and ${t.costo} >= 0 and ${t.costo} <= ${t.total}`),
  check(
    'lineas_de_ordenes_descripcion_largo',
    sql`char_length(btrim(${t.descripcion})) between 1 and ${sql.raw(String(LARGO_DE_LA_DESCRIPCION))}`,
  ),
  check(
    'lineas_de_ordenes_motivo_largo',
    sql`${t.motivoDeCierre} is null or char_length(${t.motivoDeCierre}) between 1 and ${sql.raw(String(LARGO_DEL_MOTIVO))}`,
  ),
];

type Destino = readonly [nombre: string, columna: AnyPgColumn, id: AnyPgColumn, empresa: AnyPgColumn];

/** Del mismo registro y de la misma empresa: la llave compuesta no deja citar lo ajeno. */
function llaveDelCatalogo(t: Columnas, [nombre, columna, id, empresa]: Destino) {
  return foreignKey({ name: nombre, columns: [columna, t.empresaId], foreignColumns: [id, empresa] });
}

const llaves = (t: Columnas) => [
  llaveDelCatalogo(t, ['lineas_de_ordenes_orden_fk', t.ordenId, ordenes.id, ordenes.empresaId]).onDelete('cascade'),
  ...(
    [
      ['lineas_de_ordenes_concepto_fk', t.conceptoId, conceptosDeGasto.id, conceptosDeGasto.empresaId],
      ['lineas_de_ordenes_articulo_fk', t.articuloId, articulos.id, articulos.empresaId],
      ['lineas_de_ordenes_unidad_fk', t.unidadId, unidades.id, unidades.empresaId],
      ['lineas_de_ordenes_combustible_fk', t.combustibleId, combustibles.id, combustibles.empresaId],
    ] as const
  ).map((destino) => llaveDelCatalogo(t, destino)),
];

const indices = (t: Columnas) => [
  index('lineas_de_ordenes_empresa_idx').on(t.empresaId),
  unique('lineas_de_ordenes_id_empresa_unico').on(t.id, t.empresaId),
  unique('lineas_de_ordenes_numero_unico').on(t.ordenId, t.numero),
  index('lineas_de_ordenes_orden_idx').on(t.ordenId, t.empresaId),
  index('lineas_de_ordenes_concepto_idx').on(t.conceptoId, t.empresaId),
  index('lineas_de_ordenes_articulo_idx').on(t.articuloId, t.empresaId),
  index('lineas_de_ordenes_unidad_idx').on(t.unidadId, t.empresaId),
  index('lineas_de_ordenes_combustible_idx').on(t.combustibleId, t.empresaId),
];

export const lineasDeOrdenes = esquemaCompras.table('lineas_de_ordenes', columnas, (t) => [
  ...reglas(t),
  ...llaves(t),
  ...indices(t),
  politicaPorEmpresa(),
  politicaPorPadreConAlcance({ padre: 'compras.ordenes', hija: 'compras.lineas_de_ordenes', columna: 'orden_id' }),
]);
