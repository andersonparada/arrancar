import { sql } from 'drizzle-orm';
import { check, date, index, numeric, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { llavesDeLaAplicacion, restriccionesDeForma } from './aplicaciones-de-notas.restricciones.js';
import { esquemaCuentasPorPagar } from './esquema.tablas.js';
import { monedaDeLaFila, montoEnQuetzales, quetzalesSinCambio, tipoDeCambio } from './moneda.columnas.js';

/**
 * Cuánto de cada nota de crédito rebaja cada cargo. Lo que una nota no aplica es su saldo libre. Que la suma por nota
 * no pase de su total y la de un cargo no pase de su neto lo cuida el dominio, con las filas bloqueadas.
 */
export const aplicacionesDeNotas = esquemaCuentasPorPagar.table(
  'aplicaciones_de_notas',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    /** Solo para las llaves: garantiza que nota y cargo son del mismo proveedor. */
    proveedorId: uuid().notNull(),
    notaId: uuid().notNull(),
    cargoId: uuid().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    /** La de la nota y la del cargo (la misma: las llaves compuestas lo exigen); `monto` está en ella. */
    moneda: monedaDeLaFila(),
    /** El de la fecha de la aplicación. */
    tipoDeCambio: tipoDeCambio(),
    montoEnQuetzales: montoEnQuetzales(),
    /** De dónde salió: `automatica` (al recibir la nota), `manual` (el usuario compensó el saldo libre) o `contrasena`. */
    forma: text().notNull().default('automatica'),
    /** Desde cuándo rebaja el cargo: la recepción de la nota (automática) o la fecha del acuerdo (manual). */
    fecha: date().notNull(),
    /** Referencia del acuerdo de compensación; solo en las manuales. */
    referencia: text(),
    /** La contraseña que repartió la nota; solo en las de forma `contrasena`. */
    contrasenaId: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeLaAplicacion(t),
    check('aplicaciones_distintos', sql`${t.notaId} <> ${t.cargoId}`),
    check('aplicaciones_monto_positivo', sql`${t.monto} > 0`),
    quetzalesSinCambio('aplicaciones_de_notas', t),
    check(
      'aplicaciones_referencia_valida',
      sql`${t.referencia} is null or (${t.forma} = 'manual' and char_length(${t.referencia}) between 1 and 100 and ${t.referencia} = btrim(${t.referencia}))`,
    ),
    uniqueIndex('aplicaciones_automatica_unica')
      .on(t.notaId, t.cargoId)
      .where(sql`${t.forma} = 'automatica'`),
    index('aplicaciones_nota_idx').on(t.notaId),
    index('aplicaciones_cargo_idx').on(t.cargoId),
    ...restriccionesDeForma(t),
    politicaPorEmpresa(),
  ],
);
