import { sql } from 'drizzle-orm';
import { check, date, foreignKey, index, numeric, text, timestamp, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { restriccionesDeAnulacion } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { conceptosDeGasto } from '../../../libro-de-compras/infraestructura/persistencia/conceptos-de-gasto.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import { ciclos } from './ciclos.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  localidadId: uuid().notNull(),
  cicloId: uuid().notNull(),
  lineaDeDocumentoId: uuid().notNull(),
  documentoDeCompraId: uuid().notNull(),
  /** Copia del concepto de la línea, para la partida. */
  conceptoDeGastoId: uuid().notNull(),
  /** La emisión de la compra, sin mover. */
  fechaDelOrigen: date().notNull(),
  /** Con su IVA no acreditable. */
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  ivaNoAcreditable: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
  estado: text().$type<'vigente' | 'anulada'>().notNull().default('vigente'),
  fechaDeAnulacion: date(),
  anuladoEn: timestamp({ withTimezone: true }),
  anuladoPor: uuid(),
  motivoDeAnulacion: text(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'compras_ya_contadas_ciclo_fk',
    columns: [t.cicloId, t.empresaId, t.localidadId],
    foreignColumns: [ciclos.id, ciclos.empresaId, ciclos.localidadId],
  }),
  foreignKey({
    name: 'compras_ya_contadas_linea_fk',
    columns: [t.lineaDeDocumentoId, t.documentoDeCompraId, t.empresaId],
    foreignColumns: [lineasDeDocumento.id, lineasDeDocumento.documentoId, lineasDeDocumento.empresaId],
  }),
  foreignKey({
    name: 'compras_ya_contadas_concepto_fk',
    columns: [t.conceptoDeGastoId, t.empresaId],
    foreignColumns: [conceptosDeGasto.id, conceptosDeGasto.empresaId],
  }),
];

const reglas = (t: Columnas) => [
  check('compras_ya_contadas_estado_valido', sql`${t.estado} in ('vigente', 'anulada')`),
  check('compras_ya_contadas_monto_positivo', sql`${t.monto} > 0`),
  check(
    'compras_ya_contadas_iva_no_acreditable_valido',
    sql`${t.ivaNoAcreditable} >= 0 and ${t.ivaNoAcreditable} <= ${t.monto}`,
  ),
  ...restriccionesDeAnulacion('compras_ya_contadas', { ...t, fecha: t.fechaDelOrigen }, 'anulada'),
  check(
    'compras_ya_contadas_fecha_de_anulacion_valida',
    sql`${t.fechaDeAnulacion} is null or ${t.fechaDeAnulacion} >= ${t.fechaDelOrigen}`,
  ),
];

const indices = (t: Columnas) => [
  index('compras_ya_contadas_linea_idx').on(t.lineaDeDocumentoId),
  index('compras_ya_contadas_documento_idx').on(t.documentoDeCompraId),
  index('compras_ya_contadas_ciclo_idx').on(t.cicloId),
  index('compras_ya_contadas_concepto_idx').on(t.conceptoDeGastoId),
  index('compras_ya_contadas_empresa_idx').on(t.empresaId),
];

/**
 * Lo que de una línea de compra ya estaba contado en el saldo inicial de un ciclo (CU-5g): se saca del gasto sin sumarse
 * otra vez al ciclo, así que no tiene fila en el auxiliar. Sin `delete`: se deshace. Con la seguridad por empresa y por
 * localidad (RLS).
 */
export const comprasYaContadas = esquemaCultivos.table('compras_ya_contadas', columnas, (t) => [
  ...llaves(t),
  ...reglas(t),
  ...indices(t),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);
