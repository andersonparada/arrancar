import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  primaryKey,
  text,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { textoRecortado } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { activos } from '../../../activos-fijos/infraestructura/persistencia/activos.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import { cultivos } from './cultivos.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';
import { variedades } from './variedades.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  codigo: text().notNull(),
  localidadId: uuid().notNull(),
  cultivoId: uuid().notNull(),
  variedadId: uuid(),
  fechaDeSiembra: date().notNull(),
  plantas: integer(),
  distanciamiento: text(),
  estado: text().$type<'en_formacion' | 'en_produccion' | 'retirada' | 'perdida'>().notNull().default('en_formacion'),
  fechaDeInicioDeProduccion: date(),
  activoFijoId: uuid(),
  fechaDeRetiro: date(),
  causaDeRetiro: text(),
  observaciones: text(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'plantaciones_localidad_fk',
    columns: [t.localidadId, t.empresaId],
    foreignColumns: [localidades.id, localidades.empresaId],
  }),
  foreignKey({
    name: 'plantaciones_cultivo_fk',
    columns: [t.cultivoId, t.empresaId],
    foreignColumns: [cultivos.id, cultivos.empresaId],
  }),
  foreignKey({
    name: 'plantaciones_variedad_fk',
    columns: [t.variedadId, t.empresaId, t.cultivoId],
    foreignColumns: [variedades.id, variedades.empresaId, variedades.cultivoId],
  }),
  foreignKey({
    name: 'plantaciones_activo_fijo_fk',
    columns: [t.activoFijoId, t.empresaId],
    foreignColumns: [activos.id, activos.empresaId],
  }),
];

const reglas = (t: Columnas) => [
  check('plantaciones_codigo_valido', sql`${t.codigo} ~ '^[A-Z0-9-]{1,20}$'`),
  check('plantaciones_estado_valido', sql`${t.estado} in ('en_formacion', 'en_produccion', 'retirada', 'perdida')`),
  check('plantaciones_plantas_validas', sql`${t.plantas} is null or ${t.plantas} > 0`),
  check('plantaciones_distanciamiento_valido', textoRecortado(t.distanciamiento, 40)),
  check('plantaciones_observaciones_validas', textoRecortado(t.observaciones, 500)),
  check(
    'plantaciones_inicio_de_produccion_de_su_estado',
    sql`(${t.estado} in ('en_produccion', 'retirada')) = (${t.fechaDeInicioDeProduccion} is not null) and (${t.fechaDeInicioDeProduccion} is null or ${t.fechaDeInicioDeProduccion} >= ${t.fechaDeSiembra})`,
  ),
  check(
    'plantaciones_retiro_completo',
    sql`(${t.estado} in ('retirada', 'perdida')) = (${t.fechaDeRetiro} is not null) and (${t.fechaDeRetiro} is not null) = (${t.causaDeRetiro} is not null)`,
  ),
  check('plantaciones_causa_de_retiro_valida', textoRecortado(t.causaDeRetiro, 300)),
];

/**
 * Los cultivos permanentes sembrados en una o varias parcelas de una localidad (`diseno-cultivos.md` §5.6). Además de la
 * seguridad por empresa (RLS), cada usuario solo ve las plantaciones de las localidades que ve.
 */
export const plantaciones = esquemaCultivos.table('plantaciones', columnas, (t) => [
  ...llaves(t),
  ...reglas(t),
  unique('plantaciones_codigo_unico').on(t.empresaId, t.codigo),
  unique('plantaciones_id_empresa_unico').on(t.id, t.empresaId),
  // Destino de las llaves de los ciclos y de las parcelas de la plantación.
  unique('plantaciones_id_empresa_localidad_unico').on(t.id, t.empresaId, t.localidadId),
  index('plantaciones_localidad_idx').on(t.empresaId, t.localidadId, t.estado),
  index('plantaciones_cultivo_idx').on(t.cultivoId),
  uniqueIndex('plantaciones_activo_fijo_unico')
    .on(t.activoFijoId)
    .where(sql`${t.activoFijoId} is not null`),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);

/** Las parcelas de una plantación y la superficie que ocupa en cada una (la misma localidad por llave). */
export const parcelasDePlantaciones = esquemaCultivos.table(
  'parcelas_de_plantaciones',
  {
    plantacionId: uuid().notNull(),
    parcelaId: uuid().notNull(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    localidadId: uuid().notNull(),
    superficieM2: numeric({ precision: 14, scale: 2 }).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({ name: 'parcelas_de_plantaciones_pk', columns: [t.plantacionId, t.parcelaId] }),
    foreignKey({
      name: 'parcelas_de_plantaciones_plantacion_fk',
      columns: [t.plantacionId, t.empresaId, t.localidadId],
      foreignColumns: [plantaciones.id, plantaciones.empresaId, plantaciones.localidadId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'parcelas_de_plantaciones_parcela_fk',
      columns: [t.parcelaId, t.empresaId, t.localidadId],
      foreignColumns: [parcelas.id, parcelas.empresaId, parcelas.localidadId],
    }),
    check('parcelas_de_plantaciones_superficie_valida', sql`${t.superficieM2} > 0`),
    index('parcelas_de_plantaciones_parcela_idx').on(t.parcelaId),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);
