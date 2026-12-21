import { sql } from 'drizzle-orm';
import {
  date,
  foreignKey,
  index,
  numeric,
  smallint,
  integer,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { DestinoDelFaltante, EstadoDelRetiro, FormaDeRetiro } from '../../dominio/pagos/datos-de-pago.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { reglasDeRetiro } from './retiros-de-efectivo.restricciones.js';

const dinero = () => numeric({ precision: 14, scale: 2 }).notNull().default('0');

/**
 * El efectivo que la empresa saca del banco (un cheque o una nota de débito de Bancos, con el retiro como origen) para
 * pagar sueldos en efectivo (`docs/modulos/diseno-planilla.md` §3.12 y §5.20). Se reparte entre recibos con pagos de
 * forma `efectivo`; al liquidarlo, lo que sobró se devuelve (depósito de Bancos) o queda como faltante con su motivo. No
 * se borra: se anula. Que lo repartido no pase del monto lo cuida el dominio con el retiro bloqueado y un disparador.
 */
export const retirosDeEfectivo = esquemaPlanilla.table(
  'retiros_de_efectivo',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    numero: integer().notNull(),
    anio: smallint().notNull(),
    forma: text().$type<FormaDeRetiro>().notNull(),
    /** El cheque o la nota de débito de Bancos que sacó el efectivo. */
    movimientoId: uuid().notNull(),
    custodio: text().notNull(),
    custodioUsuarioId: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
    fecha: date({ mode: 'string' }).notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    estado: text().$type<EstadoDelRetiro>().notNull().default('abierto'),
    /** Lo que se depositó de vuelta al liquidar. */
    sobrante: dinero(),
    faltante: dinero(),
    motivoDeFaltante: text(),
    /** A dónde va el faltante (`cuenta_por_cobrar_al_custodio` o `perdida`); solo con faltante. */
    destinoDelFaltante: text().$type<DestinoDelFaltante>(),
    /** El tercero del custodio a quien se le cobra el faltante (cuenta por cobrar); solo con ese destino. */
    custodioTerceroId: uuid().references(() => terceros.id),
    movimientoDeDepositoId: uuid(),
    fechaDeAnulacion: date({ mode: 'string' }),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'retiros_movimiento_fk',
      columns: [t.movimientoId, t.empresaId],
      foreignColumns: [movimientos.id, movimientos.empresaId],
    }),
    foreignKey({
      name: 'retiros_deposito_fk',
      columns: [t.movimientoDeDepositoId, t.empresaId],
      foreignColumns: [movimientos.id, movimientos.empresaId],
    }),
    unique('retiros_numero_unico').on(t.empresaId, t.anio, t.numero),
    unique('retiros_id_empresa_unico').on(t.id, t.empresaId),
    uniqueIndex('retiros_movimiento_unico').on(t.movimientoId),
    uniqueIndex('retiros_deposito_unico')
      .on(t.movimientoDeDepositoId)
      .where(sql`${t.movimientoDeDepositoId} is not null`),
    index('retiros_lista_idx').on(t.empresaId, t.estado, t.fecha),
    index('retiros_custodio_idx')
      .on(t.custodioUsuarioId)
      .where(sql`${t.custodioUsuarioId} is not null`),
    ...reglasDeRetiro(t),
    politicaPorEmpresa(),
  ],
);
