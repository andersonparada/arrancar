import { sql } from 'drizzle-orm';
import { check, foreignKey, index, numeric, smallint, text, unique, uuid, type PgColumn } from 'drizzle-orm/pg-core';
import type { RolDeCuenta } from '../../../core/contratos/contabilidad.contratos.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { departamentos } from '../../../empresas/infraestructura/persistencia/departamentos.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { cuentas } from './cuentas.tablas.js';
import { esquemaContabilidad } from './esquema.tablas.js';
import { partidas } from './partidas.tablas.js';

const columnasDeLineas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  partidaId: uuid().notNull(),
  numero: smallint().notNull(),
  cuentaId: uuid().notNull(),
  debe: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
  haber: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
  descripcion: text(),
  terceroId: uuid().references(() => terceros.id),
  cuentaBancariaId: uuid(),
  activoId: uuid(),
  documentoId: uuid(),
  permisoDeLectura: text(),
  referenciaReservada: text(),
  rol: text().$type<RolDeCuenta>(),
  llave: text(),
  localidadId: uuid(),
  departamentoId: uuid(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnasDeLineas, PgColumn>;

/** Llaves compuestas con la empresa: la partida (en cascada), la cuenta, la localidad y el departamento. */
const llaves = (t: Columnas) => [
  unique('lineas_de_partida_numero_unico').on(t.partidaId, t.numero),
  foreignKey({
    name: 'lineas_de_partida_partida_fk',
    columns: [t.partidaId, t.empresaId],
    foreignColumns: [partidas.id, partidas.empresaId],
  }).onDelete('cascade'),
  foreignKey({
    name: 'lineas_de_partida_cuenta_fk',
    columns: [t.cuentaId, t.empresaId],
    foreignColumns: [cuentas.id, cuentas.empresaId],
  }),
  foreignKey({
    name: 'lineas_de_partida_localidad_fk',
    columns: [t.localidadId, t.empresaId],
    foreignColumns: [localidades.id, localidades.empresaId],
  }),
  foreignKey({
    name: 'lineas_de_partida_departamento_fk',
    columns: [t.departamentoId, t.empresaId],
    foreignColumns: [departamentos.id, departamentos.empresaId],
  }),
];

/** Índices del Mayor (cuenta y partida) y de las búsquedas por tercero, localidad y departamento. */
const indices = (t: Columnas) => [
  index('lineas_de_partida_mayor_idx').on(t.cuentaId, t.partidaId),
  index('lineas_de_partida_tercero_idx')
    .on(t.empresaId, t.terceroId)
    .where(sql`${t.terceroId} is not null`),
  index('lineas_de_partida_localidad_idx')
    .on(t.empresaId, t.localidadId)
    .where(sql`${t.localidadId} is not null`),
  index('lineas_de_partida_departamento_idx')
    .on(t.empresaId, t.departamentoId)
    .where(sql`${t.departamentoId} is not null`),
];

/**
 * Las líneas de cada partida (`docs/modulos/diseno-contabilidad.md` §5.6): una cuenta y uno de los dos montos. Solo se
 * tocan mientras la partida es borrador (disparador `lineas_solo_en_borrador`). El tercero es de la cuenta suscriptora,
 * no de la empresa: su pertenencia la revisa el caso de uso. Los auxiliares de otros módulos (cuenta bancaria, activo,
 * documento) no llevan llave foránea: viven en módulos de los que Contabilidad no depende. Las columnas de Multimoneda
 * llegan con CT-11.
 */
export const lineasDePartida = esquemaContabilidad.table('lineas_de_partida', columnasDeLineas, (t) => [
  ...llaves(t),
  ...indices(t),
  check('lineas_de_partida_montos_validos', sql`${t.debe} >= 0 and ${t.haber} >= 0`),
  check('lineas_de_partida_debe_o_haber', sql`(${t.debe} = 0) <> (${t.haber} = 0)`),
  check(
    'lineas_de_partida_reserva_completa',
    sql`(${t.permisoDeLectura} is null) = (${t.referenciaReservada} is null)`,
  ),
  check(
    'lineas_de_partida_descripcion_larga',
    sql`${t.descripcion} is null or char_length(btrim(${t.descripcion})) between 1 and 300`,
  ),
  check('lineas_de_partida_llave_con_rol', sql`${t.llave} is null or ${t.rol} is not null`),
  check('lineas_de_partida_rol_y_llave_llenos', sql`${t.rol} <> '' and ${t.llave} <> ''`),
  politicaPorEmpresa(),
]);
