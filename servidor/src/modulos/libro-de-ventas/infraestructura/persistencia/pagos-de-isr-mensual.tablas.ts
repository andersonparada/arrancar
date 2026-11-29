import { sql } from 'drizzle-orm';
import { check, date, index, jsonb, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { esquemaLibroDeVentas } from './esquema.tablas.js';

/**
 * La marca de «ISR mensual de este mes ya pagado» (régimen opcional simplificado): guarda la clasificación de cada
 * factura al pagar, para avisar de un posible pago doble si después llega una retención. Una vigente por mes; anular
 * deja el motivo y la fila queda como rastro.
 */
export const pagosDeIsrMensual = esquemaLibroDeVentas.table(
  'pagos_de_isr_mensual',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    periodo: date().notNull(),
    pagadoEn: date().notNull(),
    foto: jsonb().notNull(),
    numeroDeFormulario: text(),
    estado: text().$type<'vigente' | 'anulado'>().notNull().default('vigente'),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    check('pagos_de_isr_mensual_periodo_primer_dia', sql`${t.periodo} = date_trunc('month', ${t.periodo})::date`),
    check('pagos_de_isr_mensual_estado_valido', sql`${t.estado} in ('vigente', 'anulado')`),
    check(
      'pagos_de_isr_mensual_formulario_largo',
      sql`${t.numeroDeFormulario} is null or char_length(btrim(${t.numeroDeFormulario})) between 1 and 40`,
    ),
    check('pagos_de_isr_mensual_foto_acotada', sql`pg_column_size(${t.foto}) <= 1048576`),
    check(
      'pagos_de_isr_mensual_anulacion_completa',
      sql`(${t.estado} = 'anulado' and ${t.anuladoEn} is not null and ${t.anuladoPor} is not null and char_length(btrim(${t.motivoDeAnulacion})) between 1 and 300)
        or (${t.estado} = 'vigente' and ${t.anuladoEn} is null and ${t.anuladoPor} is null and ${t.motivoDeAnulacion} is null)`,
    ),
    uniqueIndex('pagos_de_isr_mensual_vigente_unico')
      .on(t.empresaId, t.periodo)
      .where(sql`${t.estado} = 'vigente'`),
    index('pagos_de_isr_mensual_periodo_idx').on(t.empresaId, t.periodo),
    politicaPorEmpresa(),
  ],
);
