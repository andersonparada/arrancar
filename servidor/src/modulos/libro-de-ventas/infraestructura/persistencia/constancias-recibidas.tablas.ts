import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  numeric,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import {
  autoria,
  deLaTransaccion,
  idPrimario,
  marcasDeTiempo,
  politicaPorEmpresa,
} from '../../../core/base-datos/columnas.js';
import { cuentas } from '../../../core/cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import type { ImpuestoRetenido } from '../../dominio/retenciones/reglas-de-retencion.js';
import { esquemaLibroDeVentas } from './esquema.tablas.js';

type ColumnasDeConstancia = Record<
  | 'impuesto'
  | 'numero'
  | 'total'
  | 'estado'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion'
  | 'archivoId'
  | 'esElDocumento',
  AnyPgColumn
>;

/** Valores permitidos, rangos y la anulación completa. */
const restriccionesDeConstancia = (t: ColumnasDeConstancia) => [
  check('constancias_recibidas_impuesto_valido', sql`${t.impuesto} in ('iva', 'isr')`),
  check('constancias_recibidas_numero_largo', sql`char_length(${t.numero}) between 1 and 40`),
  check('constancias_recibidas_total_positivo', sql`${t.total} > 0`),
  check('constancias_recibidas_estado_valido', sql`${t.estado} in ('vigente', 'anulada')`),
  check(
    'constancias_recibidas_anulacion_completa',
    sql`(${t.estado} = 'anulada' and ${t.anuladoEn} is not null and ${t.anuladoPor} is not null and ${t.motivoDeAnulacion} is not null)
        or (${t.estado} = 'vigente' and ${t.anuladoEn} is null and ${t.anuladoPor} is null and ${t.motivoDeAnulacion} is null)`,
  ),
  check(
    'constancias_recibidas_motivo_largo',
    sql`${t.motivoDeAnulacion} is null or char_length(btrim(${t.motivoDeAnulacion})) between 1 and 300`,
  ),
  check('constancias_recibidas_documento_sin_archivo', sql`not ${t.esElDocumento} or ${t.archivoId} is null`),
];

/**
 * Las constancias de retención que los clientes entregan a la empresa (§5.6). Una constancia ampara varias retenciones
 * del mismo cliente e impuesto; la factura especial recibida es a la vez la venta y su constancia
 * (`es_el_documento`, sin archivo). El archivo (PDF o foto) es de `core.archivos` con dueño
 * `libro-de-ventas.constancias`. Se anula, no se borra.
 */
export const constanciasRecibidas = esquemaLibroDeVentas.table(
  'constancias_recibidas',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    cuentaId: uuid()
      .notNull()
      .default(deLaTransaccion.cuenta())
      .references(() => cuentas.id, { onDelete: 'cascade' }),
    clienteId: uuid().notNull(),
    impuesto: text().$type<ImpuestoRetenido>().notNull(),
    numero: text().notNull(),
    fecha: date().notNull(),
    total: numeric({ precision: 14, scale: 2 }).notNull(),
    archivoId: uuid().references(() => archivos.id),
    esElDocumento: boolean().notNull().default(false),
    estado: text().$type<'vigente' | 'anulada'>().notNull().default('vigente'),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...restriccionesDeConstancia(t),
    foreignKey({
      name: 'constancias_recibidas_cliente_fk',
      columns: [t.clienteId, t.cuentaId],
      foreignColumns: [clientes.id, clientes.cuentaId],
    }),
    unique('constancias_recibidas_id_empresa_unico').on(t.id, t.empresaId),
    uniqueIndex('constancias_recibidas_numero_unico')
      .on(t.empresaId, t.clienteId, t.impuesto, t.numero)
      .where(sql`${t.estado} = 'vigente'`),
    uniqueIndex('constancias_recibidas_archivo_unico')
      .on(t.archivoId)
      .where(sql`${t.archivoId} is not null`),
    index('constancias_recibidas_cliente_idx').on(t.empresaId, t.clienteId, t.fecha),
    politicaPorEmpresa(),
  ],
);
