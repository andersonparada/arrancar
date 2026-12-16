import { sql } from 'drizzle-orm';
import { check, date, foreignKey, index, numeric, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import type { EstadoDelPagoDeIsr } from '../../dominio/declaraciones/datos-de-declaracion.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

/**
 * El pago a la SAT del ISR retenido de un mes, con una nota de débito de Bancos (concepto `pago_de_isr_retenido`):
 * fase 1, un pago por mes con el total retenido (`docs/modulos/diseno-planilla.md` §3.13, C9). Un mes tiene un solo pago
 * vigente. No se borra: se anula con motivo y fecha contable.
 */
export const pagosDeIsrRetenido = esquemaPlanilla.table(
  'pagos_de_isr_retenido',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    /** Primer día del mes en que se devengaron las planillas que retuvieron. */
    mes: date({ mode: 'string' }).notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    fecha: date({ mode: 'string' }).notNull(),
    movimientoId: uuid().notNull(),
    estado: text().$type<EstadoDelPagoDeIsr>().notNull().default('vigente'),
    fechaDeAnulacion: date({ mode: 'string' }),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'pagos_de_isr_movimiento_fk',
      columns: [t.movimientoId, t.empresaId],
      foreignColumns: [movimientos.id, movimientos.empresaId],
    }),
    unique('pagos_de_isr_id_empresa_unico').on(t.id, t.empresaId),
    uniqueIndex('pagos_de_isr_mes_vigente_unico')
      .on(t.empresaId, t.mes)
      .where(sql`${t.estado} = 'vigente'`),
    uniqueIndex('pagos_de_isr_movimiento_unico').on(t.movimientoId),
    index('pagos_de_isr_lista_idx').on(t.empresaId, t.mes),
    check('pagos_de_isr_mes_primer_dia', sql`extract(day from ${t.mes}) = 1`),
    check('pagos_de_isr_monto_positivo', sql`${t.monto} > 0`),
    check('pagos_de_isr_estado_valido', sql`${t.estado} in ('vigente', 'anulado')`),
    check(
      'pagos_de_isr_anulacion_completa',
      sql`(${t.estado} = 'anulado') = (${t.fechaDeAnulacion} is not null) and (${t.fechaDeAnulacion} is not null) = (${t.motivoDeAnulacion} is not null)`,
    ),
    politicaPorEmpresa(),
  ],
);
