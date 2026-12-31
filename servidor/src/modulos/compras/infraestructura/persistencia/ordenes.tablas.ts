import { sql } from 'drizzle-orm';
import {
  char,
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
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcanceOpcional } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { departamentos } from '../../../empresas/infraestructura/persistencia/departamentos.tablas.js';
import {
  ALCANCE_DE_LOCALIDADES,
  localidades,
} from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { ESTADOS_DE_ORDEN, type EstadoDeOrden } from '../../dominio/orden.js';
import { LARGO_DE_LOS_TEXTOS, LARGO_DEL_MOTIVO } from '../../dominio/reglas-de-la-orden.js';
import { esquemaCompras } from './esquema.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  numero: integer(),
  anioDeNumero: smallint(),
  proveedorId: uuid().notNull(),
  /** La cuenta del proveedor: la llave compuesta impide citar el de otra cuenta. */
  cuentaId: uuid().notNull(),
  fecha: date({ mode: 'string' }).notNull(),
  fechaEsperada: date({ mode: 'string' }),
  enviadaEn: timestamp({ withTimezone: true }),
  localidadId: uuid(),
  departamentoId: uuid(),
  moneda: char({ length: 3 }).notNull(),
  tipoDeCambioPactado: numeric({ precision: 14, scale: 6 }),
  tipoDeCambioOficial: numeric({ precision: 16, scale: 8 }).notNull(),
  totalConIva: numeric({ precision: 14, scale: 2 }).notNull(),
  totalEnQuetzales: numeric({ precision: 14, scale: 2 }).notNull(),
  estado: text().$type<EstadoDeOrden>().notNull().default('borrador'),
  version: smallint().notNull().default(1),
  revision: integer().notNull().default(1),
  condiciones: text(),
  observaciones: text(),
  cerradaPor: uuid(),
  cerradaEn: timestamp({ withTimezone: true }),
  motivoDeCierre: text(),
  anuladaPor: uuid(),
  anuladaEn: timestamp({ withTimezone: true }),
  motivoDeAnulacion: text(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const completo = (estado: string, t: Columnas, desenlace: readonly [AnyPgColumn, AnyPgColumn, AnyPgColumn]) => {
  const [quien, cuando, motivo] = desenlace;
  const es = sql.raw(`'${estado}'`);
  return sql`(${t.estado} = ${es}) = (${quien} is not null) and (${quien} is null) = (${cuando} is null) and (${cuando} is null) = (${motivo} is null)`;
};

const reglasDeEstado = (t: Columnas) => [
  check('ordenes_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DE_ORDEN)})`),
  check('ordenes_numero_completo', sql`(${t.numero} is null) = (${t.anioDeNumero} is null)`),
  check('ordenes_numero_segun_estado', sql`${t.estado} in ('borrador', 'anulada') or ${t.numero} is not null`),
  check('ordenes_envio_con_numero', sql`(${t.numero} is null) = (${t.enviadaEn} is null)`),
  check('ordenes_cierre_completo', completo('cerrada', t, [t.cerradaPor, t.cerradaEn, t.motivoDeCierre])),
  check('ordenes_anulacion_completa', completo('anulada', t, [t.anuladaPor, t.anuladaEn, t.motivoDeAnulacion])),
  check('ordenes_version_positiva', sql`${t.version} >= 1`),
];

const reglasDeDatos = (t: Columnas) => [
  check('ordenes_montos_no_negativos', sql`${t.totalConIva} >= 0 and ${t.totalEnQuetzales} >= 0`),
  check('ordenes_tipo_pactado', sql`${t.tipoDeCambioPactado} is null or ${t.tipoDeCambioPactado} > 0`),
  check('ordenes_fecha_esperada', sql`${t.fechaEsperada} is null or ${t.fechaEsperada} >= ${t.fecha}`),
  check('ordenes_condiciones_largo', textoRecortado(t.condiciones, LARGO_DE_LOS_TEXTOS)),
  check('ordenes_observaciones_largo', textoRecortado(t.observaciones, LARGO_DE_LOS_TEXTOS)),
  check('ordenes_motivo_de_cierre_largo', textoRecortado(t.motivoDeCierre, LARGO_DEL_MOTIVO)),
  check('ordenes_motivo_de_anulacion_largo', textoRecortado(t.motivoDeAnulacion, LARGO_DEL_MOTIVO)),
];

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'ordenes_proveedor_fk',
    columns: [t.proveedorId, t.cuentaId],
    foreignColumns: [proveedores.id, proveedores.cuentaId],
  }),
  foreignKey({
    name: 'ordenes_localidad_fk',
    columns: [t.localidadId, t.empresaId],
    foreignColumns: [localidades.id, localidades.empresaId],
  }),
  foreignKey({
    name: 'ordenes_departamento_fk',
    columns: [t.departamentoId, t.empresaId],
    foreignColumns: [departamentos.id, departamentos.empresaId],
  }),
];

const indices = (t: Columnas) => [
  unique('ordenes_id_empresa_unico').on(t.id, t.empresaId),
  uniqueIndex('ordenes_numero_unico').on(t.empresaId, t.anioDeNumero, t.numero),
  index('ordenes_fecha_idx').on(t.empresaId, t.fecha),
  index('ordenes_proveedor_idx').on(t.proveedorId, t.cuentaId),
  index('ordenes_localidad_idx').on(t.localidadId, t.empresaId),
  index('ordenes_departamento_idx').on(t.departamentoId, t.empresaId),
];

/** Las órdenes de compra; se ven las de la empresa y, con localidades, las que el usuario alcanza. */
export const ordenes = esquemaCompras.table('ordenes', columnas, (t) => [
  ...reglasDeEstado(t),
  ...reglasDeDatos(t),
  ...llaves(t),
  ...indices(t),
  politicaPorEmpresa(),
  politicaPorAlcanceOpcional(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);
