import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  numeric,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { restriccionesDeAnulacion, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import type { BaseDeLaCosecha } from '../../dominio/base-de-la-cosecha.js';
import type { ConfiguracionDeCosechasDelCiclo as Fija } from '../../dominio/configuracion-de-cosechas-del-ciclo.js';
import { reglasDeConfiguracionDeCosechas } from './ciclos-configuracion.tablas.js';
import { cultivos } from './cultivos.tablas.js';
import { destinos } from './destinos.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';
import { plantaciones } from './plantaciones.tablas.js';
import { variedades } from './variedades.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  codigo: text().notNull(),
  nombre: text().notNull(),
  localidadId: uuid().notNull(),
  clase: text().$type<'anual' | 'formacion' | 'campana' | 'productivo'>().notNull(),
  cultivoId: uuid().notNull(),
  variedadId: uuid(),
  destinoId: uuid(),
  plantacionId: uuid(),
  asociadoACicloId: uuid(),
  divididoDeCicloId: uuid(),
  fechaDeSiembraPlaneada: date().notNull(),
  fechaDeSiembra: date(),
  fechaDeCosechaEsperada: date(),
  produccionEsperada: numeric({ precision: 14, scale: 4 }),
  estado: text().$type<'planificado' | 'en_curso' | 'cerrado' | 'anulado'>().notNull().default('planificado'),
  fechaDeCierre: date(),
  fechaDeCierreRevertido: date(),
  saldoInicialEn: date(),
  observaciones: text(),
  fechaDeAnulacion: date(),
  anuladoEn: timestamp({ withTimezone: true }),
  anuladoPor: uuid(),
  motivoDeAnulacion: text(),
  /** Con qué se calcula la renta en porcentaje, copiada con la primera cosecha (CU-7h). */
  baseDeLaCosecha: text().$type<BaseDeLaCosecha>(),
  coproductoAparte: text().$type<Fija['coproductoAparte']>(),
  subproductoAparte: text().$type<Fija['subproductoAparte']>(),
  sinProduccionEsperada: text().$type<Fija['sinProduccionEsperada']>(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const llavesDeReferencias = (t: Columnas) => [
  foreignKey({
    name: 'ciclos_localidad_fk',
    columns: [t.localidadId, t.empresaId],
    foreignColumns: [localidades.id, localidades.empresaId],
  }),
  foreignKey({
    name: 'ciclos_cultivo_fk',
    columns: [t.cultivoId, t.empresaId],
    foreignColumns: [cultivos.id, cultivos.empresaId],
  }),
  foreignKey({
    name: 'ciclos_variedad_fk',
    columns: [t.variedadId, t.empresaId, t.cultivoId],
    foreignColumns: [variedades.id, variedades.empresaId, variedades.cultivoId],
  }),
  foreignKey({
    name: 'ciclos_destino_fk',
    columns: [t.destinoId, t.empresaId],
    foreignColumns: [destinos.id, destinos.empresaId],
  }),
];

const llavesDeVinculos = (t: Columnas) => [
  foreignKey({
    name: 'ciclos_plantacion_fk',
    columns: [t.plantacionId, t.empresaId, t.localidadId],
    foreignColumns: [plantaciones.id, plantaciones.empresaId, plantaciones.localidadId],
  }),
  foreignKey({
    name: 'ciclos_asociado_fk',
    columns: [t.asociadoACicloId, t.empresaId, t.localidadId],
    foreignColumns: [t.id, t.empresaId, t.localidadId],
  }),
  foreignKey({
    name: 'ciclos_dividido_de_fk',
    columns: [t.divididoDeCicloId, t.empresaId, t.localidadId],
    foreignColumns: [t.id, t.empresaId, t.localidadId],
  }),
];

const reglas = (t: Columnas) => [
  check('ciclos_codigo_valido', sql`${t.codigo} ~ '^[A-Z0-9-]{1,20}$'`),
  check('ciclos_nombre_valido', sql`char_length(${t.nombre}) between 1 and 120 and ${t.nombre} = btrim(${t.nombre})`),
  check('ciclos_clase_valida', sql`${t.clase} in ('anual', 'formacion', 'campana', 'productivo')`),
  check('ciclos_estado_valido', sql`${t.estado} in ('planificado', 'en_curso', 'cerrado', 'anulado')`),
  check('ciclos_plantacion_de_su_clase', sql`(${t.clase} in ('anual', 'productivo')) = (${t.plantacionId} is null)`),
  check('ciclos_asociado_distinto', sql`${t.asociadoACicloId} is null or ${t.asociadoACicloId} <> ${t.id}`),
  check('ciclos_dividido_distinto', sql`${t.divididoDeCicloId} is null or ${t.divididoDeCicloId} <> ${t.id}`),
  check(
    'ciclos_cosecha_esperada_valida',
    sql`${t.fechaDeCosechaEsperada} is null or ${t.fechaDeCosechaEsperada} >= ${t.fechaDeSiembraPlaneada}`,
  ),
  check('ciclos_produccion_esperada_valida', sql`${t.produccionEsperada} is null or ${t.produccionEsperada} > 0`),
  check('ciclos_cierre_de_su_estado', sql`(${t.estado} = 'cerrado') = (${t.fechaDeCierre} is not null)`),
  ...reglasDeConfiguracionDeCosechas(t),
  check('ciclos_observaciones_validas', textoRecortado(t.observaciones, 500)),
  ...restriccionesDeAnulacion('ciclos', { ...t, fecha: t.fechaDeSiembraPlaneada }),
];

const unicosEIndices = (t: Columnas) => [
  unique('ciclos_codigo_unico').on(t.empresaId, t.codigo),
  unique('ciclos_id_empresa_unico').on(t.id, t.empresaId),
  // Destino de las llaves de las parcelas, el presupuesto y los movimientos del ciclo.
  unique('ciclos_id_empresa_localidad_unico').on(t.id, t.empresaId, t.localidadId),
  // Una sola formación viva por plantación.
  uniqueIndex('ciclos_una_formacion_por_plantacion')
    .on(t.plantacionId)
    .where(sql`${t.clase} = 'formacion' and ${t.estado} <> 'anulado'`),
  index('ciclos_localidad_estado_idx').on(t.empresaId, t.localidadId, t.estado),
  index('ciclos_cultivo_idx').on(t.cultivoId),
  index('ciclos_plantacion_idx')
    .on(t.plantacionId)
    .where(sql`${t.plantacionId} is not null`),
  index('ciclos_destino_idx')
    .on(t.destinoId)
    .where(sql`${t.destinoId} is not null`),
  index('ciclos_dividido_de_idx')
    .on(t.divididoDeCicloId)
    .where(sql`${t.divididoDeCicloId} is not null`),
];

/**
 * La unidad de costo: un ciclo anual, productivo, de formación o de campaña (`diseno-cultivos.md` §5.7, §22.2 y §22.3).
 * Además de la seguridad por empresa (RLS), cada usuario solo ve los de las localidades que ve. `clase`, `localidad_id`
 * y `cultivo_id` nunca cambian (restricción de privilegios).
 */
export const ciclos = esquemaCultivos.table('ciclos', columnas, (t) => [
  ...llavesDeReferencias(t),
  ...llavesDeVinculos(t),
  ...reglas(t),
  ...unicosEIndices(t),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);

type ColumnasDeOrigen = Record<'cantidadOriginal' | 'unidadOriginal' | 'varasPorLadoDeCuerda', AnyPgColumn>;

/** Lo que se escribió (cantidad y unidad) va completo o no va. */
const reglasDeOrigen = (t: ColumnasDeOrigen) => [
  check(
    'parcelas_de_ciclos_unidad_valida',
    sql`(${t.cantidadOriginal} is null) = (${t.unidadOriginal} is null) and (${t.unidadOriginal} is null or ${t.unidadOriginal} in ('m2', 'hectarea', 'manzana', 'cuerda', 'vara_cuadrada', 'caballeria'))`,
  ),
  check(
    'parcelas_de_ciclos_varas_validas',
    sql`(${t.unidadOriginal} = 'cuerda') = (${t.varasPorLadoDeCuerda} is not null) and (${t.varasPorLadoDeCuerda} is null or ${t.varasPorLadoDeCuerda} between 1 and 100)`,
  ),
];

/**
 * Las parcelas de un ciclo con el área sembrada de cada una, tal como se escribió y en m². La llave al ciclo es
 * `no action`: `EliminarCiclo` borra primero las parcelas en su propia transacción.
 */
export const parcelasDeCiclos = esquemaCultivos.table(
  'parcelas_de_ciclos',
  {
    cicloId: uuid().notNull(),
    parcelaId: uuid().notNull(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    localidadId: uuid().notNull(),
    areaSembradaM2: numeric({ precision: 14, scale: 2 }).notNull(),
    cantidadOriginal: numeric({ precision: 16, scale: 4 }),
    unidadOriginal: text(),
    varasPorLadoDeCuerda: smallint(),
    factorDeOcupacion: numeric({ precision: 3, scale: 2 }).notNull().default('1'),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({ name: 'parcelas_de_ciclos_pk', columns: [t.cicloId, t.parcelaId] }),
    foreignKey({
      name: 'parcelas_de_ciclos_ciclo_fk',
      columns: [t.cicloId, t.empresaId, t.localidadId],
      foreignColumns: [ciclos.id, ciclos.empresaId, ciclos.localidadId],
    }),
    foreignKey({
      name: 'parcelas_de_ciclos_parcela_fk',
      columns: [t.parcelaId, t.empresaId, t.localidadId],
      foreignColumns: [parcelas.id, parcelas.empresaId, parcelas.localidadId],
    }),
    // Destino de la llave de las labores: solo una parcela del ciclo, y de la misma empresa.
    unique('parcelas_de_ciclos_ciclo_parcela_empresa_unico').on(t.cicloId, t.parcelaId, t.empresaId),
    check('parcelas_de_ciclos_area_valida', sql`${t.areaSembradaM2} > 0`),
    check('parcelas_de_ciclos_factor_valido', sql`${t.factorDeOcupacion} between 0 and 1`),
    ...reglasDeOrigen(t),
    index('parcelas_de_ciclos_parcela_idx').on(t.parcelaId),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);
