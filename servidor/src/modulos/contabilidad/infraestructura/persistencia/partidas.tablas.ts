import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type PgColumn,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import {
  ESTADOS_DE_PARTIDA,
  TIPOS_DE_PARTIDA,
  type EstadoDePartida,
  type TipoDePartida,
} from '../../dominio/tipos-de-partida.js';
import { esquemaContabilidad } from './esquema.tablas.js';
import { hechos } from './hechos.tablas.js';
import { periodos } from './periodos.tablas.js';

const enSql = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

const columnasDePartidas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  numero: integer(),
  anioDeNumero: integer(),
  /** El correlativo del Diario por ejercicio, en orden de fecha: lo da el cierre del mes y lo quita su reapertura (P-3 b). */
  numeroDeDiario: integer(),
  tipo: text().$type<TipoDePartida>().notNull(),
  estado: text().$type<EstadoDePartida>().notNull().default('borrador'),
  fecha: date({ mode: 'string' }).notNull(),
  fechaDelHecho: date({ mode: 'string' }),
  ejercicio: smallint().notNull(),
  mes: smallint().notNull(),
  glosa: text().notNull(),
  total: numeric({ precision: 14, scale: 2 }).notNull(),
  esConciliatoria: boolean().notNull().default(false),
  /** La contraria o la reversa nacida de anular o corregir algo que recogió la apertura (CT-ORI-h). */
  deLoRecogido: boolean().notNull().default(false),
  /** El hecho que la originó (CT-4): su evento se contabilizó en esta partida. */
  hechoEventoId: uuid(),
  origenModulo: text(),
  origenDocumentoId: uuid(),
  reversaDeId: uuid(),
  respaldoArchivoId: uuid(),
  referenciaDeRespaldo: text(),
  enviadaPor: uuid(),
  aprobadaPor: uuid(),
  aprobadaEn: timestamp({ withTimezone: true }),
  anuladaEn: timestamp({ withTimezone: true }),
  anuladaPor: uuid(),
  motivoDeAnulacion: text(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnasDePartidas, PgColumn>;

/** Llaves compuestas con la empresa: período, hecho, la partida que se reversa y el archivo de respaldo. */
const llaves = (t: Columnas) => [
  unique('partidas_id_empresa_unico').on(t.id, t.empresaId),
  foreignKey({
    name: 'partidas_periodo_fk',
    columns: [t.empresaId, t.ejercicio, t.mes],
    foreignColumns: [periodos.empresaId, periodos.ejercicio, periodos.mes],
  }),
  foreignKey({
    name: 'partidas_hecho_fk',
    columns: [t.empresaId, t.hechoEventoId],
    foreignColumns: [hechos.empresaId, hechos.eventoId],
  }),
  foreignKey({
    name: 'partidas_reversa_de_fk',
    columns: [t.reversaDeId, t.empresaId],
    foreignColumns: [t.id, t.empresaId],
  }),
  foreignKey({
    name: 'partidas_respaldo_fk',
    columns: [t.respaldoArchivoId, t.empresaId],
    foreignColumns: [archivos.id, archivos.empresaId],
  }),
];

/** Una sola apertura vigente por módulo (las del contador no llevan módulo). */
const aperturaDeModuloUnica = (t: Columnas) =>
  uniqueIndex('partidas_apertura_de_modulo_unica')
    .on(t.empresaId, t.origenModulo)
    .where(sql`${t.tipo} = 'apertura' and ${t.origenModulo} is not null and ${t.estado} <> 'anulada'`);

/** Una sola partida de cierre contabilizada por ejercicio. */
const cierreUnico = (t: Columnas) =>
  uniqueIndex('partidas_cierre_unico')
    .on(t.empresaId, t.ejercicio)
    .where(sql`${t.tipo} = 'cierre' and ${t.estado} = 'contabilizada'`);

/** Índices del Diario, de los borradores, de «la partida de un documento» y de las reversas. */
const indices = (t: Columnas) => [
  uniqueIndex('partidas_numero_unico')
    .on(t.empresaId, t.anioDeNumero, t.numero)
    .where(sql`${t.numero} is not null`),
  uniqueIndex('partidas_una_reversa_vigente')
    .on(t.reversaDeId)
    .where(sql`${t.reversaDeId} is not null and ${t.estado} <> 'anulada'`),
  uniqueIndex('partidas_respaldo_unico')
    .on(t.respaldoArchivoId)
    .where(sql`${t.respaldoArchivoId} is not null`),
  uniqueIndex('partidas_numero_de_diario_unico')
    .on(t.empresaId, t.ejercicio, t.numeroDeDiario)
    .where(sql`${t.numeroDeDiario} is not null`),
  index('partidas_diario_idx').on(t.empresaId, t.fecha, t.numero),
  index('partidas_pendientes_idx')
    .on(t.empresaId, t.estado)
    .where(sql`${t.estado} in ('borrador', 'por_aprobar')`),
  index('partidas_origen_idx')
    .on(t.empresaId, t.origenModulo, t.origenDocumentoId)
    .where(sql`${t.origenDocumentoId} is not null`),
  index('partidas_hecho_idx').on(t.hechoEventoId),
  index('partidas_reversa_de_idx').on(t.reversaDeId),
];

/** Estados, números y fechas: lo que la base garantiza aunque el código falle. */
const estadosYFechas = (t: Columnas) => [
  check('partidas_tipo_valido', sql`${t.tipo} in (${enSql(TIPOS_DE_PARTIDA)})`),
  check('partidas_cierre_solo_en_el_13', sql`${t.tipo} <> 'cierre' or ${t.mes} = 13`),
  check('partidas_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DE_PARTIDA)})`),
  check('partidas_numero_segun_estado', sql`(${t.numero} is null) = (${t.estado} in ('borrador', 'por_aprobar'))`),
  check('partidas_anio_con_numero', sql`(${t.numero} is null) = (${t.anioDeNumero} is null)`),
  check('partidas_diario_solo_con_numero', sql`${t.numeroDeDiario} is null or ${t.numero} is not null`),
  check('partidas_diario_positivo', sql`${t.numeroDeDiario} is null or ${t.numeroDeDiario} > 0`),
  check('partidas_ejercicio_de_la_fecha', sql`${t.ejercicio} = extract(year from ${t.fecha})`),
  check(
    'partidas_mes_de_la_fecha',
    sql`${t.mes} = extract(month from ${t.fecha}) or (${t.mes} = 13 and extract(month from ${t.fecha}) = 12 and extract(day from ${t.fecha}) = 31)`,
  ),
  check(
    'partidas_fecha_del_hecho',
    sql`${t.fechaDelHecho} is null or ${t.fecha} >= ${t.fechaDelHecho} or ${t.tipo} = 'apertura'`,
  ),
];

/** El contenido: glosa, total, origen, respaldo, anulación y aprobación. */
const contenido = (t: Columnas) => [
  check('partidas_glosa_larga', sql`char_length(btrim(${t.glosa})) between 1 and 500`),
  check('partidas_total_no_negativo', sql`${t.total} >= 0`),
  check('partidas_automatica_con_hecho', sql`(${t.tipo} = 'automatica') = (${t.hechoEventoId} is not null)`),
  check('partidas_origen_completo', sql`(${t.origenModulo} is null) = (${t.origenDocumentoId} is null)`),
  check(
    'partidas_referencia_larga',
    sql`${t.referenciaDeRespaldo} is null or char_length(btrim(${t.referenciaDeRespaldo})) between 1 and 150`,
  ),
  check(
    'partidas_anulacion_completa',
    sql`(${t.estado} = 'anulada') = (${t.anuladaEn} is not null and ${t.anuladaPor} is not null and ${t.motivoDeAnulacion} is not null)`,
  ),
  check(
    'partidas_motivo_de_anulacion_largo',
    sql`${t.motivoDeAnulacion} is null or char_length(btrim(${t.motivoDeAnulacion})) between 1 and 500`,
  ),
  check('partidas_aprobacion_completa', sql`(${t.aprobadaPor} is null) = (${t.aprobadaEn} is null)`),
];

/**
 * Los asientos de la contabilidad (`docs/modulos/diseno-contabilidad.md` §5.5). El número lo da `core.correlativos`
 * (`contabilidad.partidas`, por año) al contabilizar. Los disparadores de la migración `--custom` impiden tocar lo
 * contabilizado, borrar lo que no es borrador y contabilizar lo que no cuadra. No lleva `reversada_por`: la reversa
 * apunta a su original con `reversa_de_id` y la original lo deduce.
 */
export const partidas = esquemaContabilidad.table('partidas', columnasDePartidas, (t) => [
  ...llaves(t),
  ...indices(t),
  aperturaDeModuloUnica(t),
  cierreUnico(t),
  ...estadosYFechas(t),
  ...contenido(t),
  politicaPorEmpresa(),
]);
