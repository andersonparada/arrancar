import { sql } from 'drizzle-orm';
import { check, date, foreignKey, index, numeric, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { cuentasBancarias } from '../../../bancos/infraestructura/persistencia/cuentas-bancarias.tablas.js';
import { movimientos as movimientosDeBancos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import {
  columnasDeAnulacion,
  columnasDeMoneda,
  largoOpcional,
  restriccionesDeAnulacion,
  soloQuetzales,
  type Cols,
} from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

export type EstadoDeDepositoDeEfectivo = 'vigente' | 'anulado';

type T = Cols<
  | 'id'
  | 'empresaId'
  | 'cuentaBancariaId'
  | 'movimientoId'
  | 'fecha'
  | 'totalDeRecibos'
  | 'montoDepositado'
  | 'diferencia'
  | 'motivoDeDiferencia'
  | 'referencia'
  | 'moneda'
  | 'tipoDeCambio'
  | 'estado'
  | 'fechaDeAnulacion'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion'
>;

const llaves = (t: T) => [
  foreignKey({
    name: 'depositos_de_efectivo_cuenta_bancaria_fk',
    columns: [t.cuentaBancariaId, t.empresaId],
    foreignColumns: [cuentasBancarias.id, cuentasBancarias.empresaId],
  }),
  foreignKey({
    name: 'depositos_de_efectivo_movimiento_fk',
    columns: [t.movimientoId, t.empresaId],
    foreignColumns: [movimientosDeBancos.id, movimientosDeBancos.empresaId],
  }),
];

const unicosEIndices = (t: T) => [
  unique('depositos_de_efectivo_id_empresa_unico').on(t.id, t.empresaId),
  uniqueIndex('depositos_de_efectivo_movimiento_unico').on(t.movimientoId),
  index('depositos_de_efectivo_fecha_idx').on(t.empresaId, t.fecha),
  index('depositos_de_efectivo_cuenta_bancaria_idx').on(t.cuentaBancariaId),
];

const restricciones = (t: T) => [
  check('depositos_de_efectivo_estado_valido', sql`${t.estado} in ('vigente', 'anulado')`),
  check('depositos_de_efectivo_montos_positivos', sql`${t.totalDeRecibos} > 0 and ${t.montoDepositado} > 0`),
  check('depositos_de_efectivo_diferencia_cuadra', sql`${t.diferencia} = ${t.montoDepositado} - ${t.totalDeRecibos}`),
  check('depositos_de_efectivo_diferencia_con_motivo', sql`(${t.diferencia} = 0) = (${t.motivoDeDiferencia} is null)`),
  check(
    'depositos_de_efectivo_fecha_de_anulacion_coherente',
    sql`(${t.estado} = 'anulado') = (${t.fechaDeAnulacion} is not null)`,
  ),
  largoOpcional('depositos_de_efectivo_motivo_de_diferencia_largo', t.motivoDeDiferencia, 300),
  largoOpcional('depositos_de_efectivo_referencia_larga', t.referencia, 100),
  soloQuetzales('depositos_de_efectivo_solo_quetzales', t),
  ...restriccionesDeAnulacion('depositos_de_efectivo', t, 'anulado'),
];

/**
 * Un depósito del efectivo cobrado directo (§24.8-E, decisión del 2026-12-02): reúne uno o varios recibos directos en
 * efectivo y los liga a la nota de crédito de Bancos con que se depositaron (`movimiento_id`, de la orden de Bancos).
 * `diferencia = depositado − recibos`: distinta de cero exige su motivo. Nunca se borra: al anularlo, la nota se anula
 * en Bancos y los recibos vuelven a estar pendientes (`cobros.deposito_de_efectivo_id` queda nulo).
 */
export const depositosDeEfectivo = esquemaCuentasPorCobrar.table(
  'depositos_de_efectivo',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    cuentaBancariaId: uuid().notNull(),
    movimientoId: uuid().notNull(),
    fecha: date().notNull(),
    totalDeRecibos: numeric({ precision: 14, scale: 2 }).notNull(),
    montoDepositado: numeric({ precision: 14, scale: 2 }).notNull(),
    diferencia: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
    motivoDeDiferencia: text(),
    /** La boleta o referencia del depósito. */
    referencia: text(),
    ...columnasDeMoneda(),
    estado: text().$type<EstadoDeDepositoDeEfectivo>().notNull().default('vigente'),
    fechaDeAnulacion: date(),
    ...columnasDeAnulacion(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...llaves(t), ...unicosEIndices(t), ...restricciones(t), politicaPorEmpresa()],
);
