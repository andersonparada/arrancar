import { sql } from 'drizzle-orm';
import {
  date,
  foreignKey,
  index,
  integer,
  numeric,
  smallint,
  text,
  unique,
  uniqueIndex,
  uuid,
  timestamp,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import type { EstadoDelPago, FormaDePago } from '../../dominio/pagos/datos-de-pago.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { reglasDePago } from './pagos.restricciones.js';
import { retirosDeEfectivo } from './retiros-de-efectivo.tablas.js';

type ColumnasConLlave = Record<'id' | 'empresaId' | 'movimientoId' | 'retiroId' | 'reemplazaAId', AnyPgColumn>;

/** Las llaves hacia el movimiento, el retiro y el pago que reemplaza. */
function llaves(t: ColumnasConLlave) {
  return [
    foreignKey({
      name: 'pagos_movimiento_fk',
      columns: [t.movimientoId, t.empresaId],
      foreignColumns: [movimientos.id, movimientos.empresaId],
    }),
    foreignKey({
      name: 'pagos_retiro_fk',
      columns: [t.retiroId, t.empresaId],
      foreignColumns: [retirosDeEfectivo.id, retirosDeEfectivo.empresaId],
    }),
    foreignKey({
      name: 'pagos_reemplaza_fk',
      columns: [t.reemplazaAId, t.empresaId],
      foreignColumns: [t.id, t.empresaId],
    }),
    uniqueIndex('pagos_reemplazo_unico')
      .on(t.reemplazaAId)
      .where(sql`${t.reemplazaAId} is not null`),
  ];
}

/**
 * Un pago de planilla (`docs/modulos/diseno-planilla.md` §3.12 y §5.19): una transferencia en lote (una nota de
 * débito), un cheque por recibo, el reparto de un retiro de efectivo o un pago en efectivo sin banco. Su monto es la
 * suma de los recibos vigentes (disparador diferido, S16). No se borra: se anula con motivo y fecha contable.
 */
export const pagos = esquemaPlanilla.table(
  'pagos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    numero: integer().notNull(),
    anio: smallint().notNull(),
    forma: text().$type<FormaDePago>().notNull(),
    fecha: date({ mode: 'string' }).notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    /** La nota de débito o el cheque de Bancos (transferencia y cheque). */
    movimientoId: uuid(),
    /** El retiro de donde sale el efectivo (forma `efectivo`). */
    retiroId: uuid(),
    /** Quién pagó, en texto, cuando no hay banco (forma `efectivo_sin_banco`, P-5). */
    pagador: text(),
    estado: text().$type<EstadoDelPago>().notNull().default('vigente'),
    fechaDeAnulacion: date({ mode: 'string' }),
    motivoDeAnulacion: text(),
    /** El día en que de verdad se entregó el efectivo, si no es `fecha` (la de los libros). */
    fechaDeEntrega: date({ mode: 'string' }),
    /** El pago que este reemplaza al corregir su fecha con partidas. */
    reemplazaAId: uuid(),
    corregidoEn: timestamp({ withTimezone: true }),
    corregidoPor: uuid(),
    motivoDeCorreccion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llaves(t),
    unique('pagos_numero_unico').on(t.empresaId, t.anio, t.numero),
    unique('pagos_id_empresa_unico').on(t.id, t.empresaId),
    uniqueIndex('pagos_movimiento_unico')
      .on(t.movimientoId)
      .where(sql`${t.movimientoId} is not null`),
    index('pagos_retiro_idx')
      .on(t.retiroId)
      .where(sql`${t.retiroId} is not null`),
    index('pagos_lista_idx').on(t.empresaId, t.estado, t.fecha),
    ...reglasDePago(t),
    politicaPorEmpresa(),
  ],
);
