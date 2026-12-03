import { sql } from 'drizzle-orm';
import { check, date, foreignKey, index, numeric, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { documentos } from './documentos.tablas.js';
import { esquemaLibroDeVentas } from './esquema.tablas.js';

/**
 * Lo que de «Clientes sin auxiliar» ya salió de ahí porque el documento entró a la cartera (`docs/modulos/diseno-ventas-y-caja.md`
 * §24.10-L1): una fila por baja, con su anulación completa. Solo la escribe quien ingresa el cargo a la cartera
 * (`CXC-1s`); el saldo por documento se calcula, no se guarda. `referencia_en_destino_id` no lleva llave: Libro de
 * ventas no depende de la cartera. El documento con bajas no se elimina (la llave no cae en cascada). Sin `delete`
 * para la aplicación; `update` solo en la anulación.
 */
export const bajasSinCartera = esquemaLibroDeVentas.table(
  'bajas_sin_cartera',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    documentoId: uuid().notNull(),
    forma: text().$type<'ingreso_a_cartera'>().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    fecha: date().notNull(),
    /** El cargo o el saldo a favor que nació en la cartera. */
    referenciaEnDestinoId: uuid(),
    estado: text().$type<'vigente' | 'anulada'>().notNull().default('vigente'),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    check('bajas_sin_cartera_forma_valida', sql`${t.forma} in ('ingreso_a_cartera')`),
    check('bajas_sin_cartera_monto_positivo', sql`${t.monto} > 0`),
    check('bajas_sin_cartera_estado_valido', sql`${t.estado} in ('vigente', 'anulada')`),
    check(
      'bajas_sin_cartera_anulacion_completa',
      sql`(${t.estado} = 'anulada' and ${t.anuladoEn} is not null and ${t.anuladoPor} is not null and ${t.motivoDeAnulacion} is not null)
        or (${t.estado} = 'vigente' and ${t.anuladoEn} is null and ${t.anuladoPor} is null and ${t.motivoDeAnulacion} is null)`,
    ),
    check(
      'bajas_sin_cartera_motivo_de_anulacion_largo',
      sql`${t.motivoDeAnulacion} is null or char_length(btrim(${t.motivoDeAnulacion})) between 1 and 300`,
    ),
    foreignKey({
      name: 'bajas_sin_cartera_documento_fk',
      columns: [t.documentoId, t.empresaId],
      foreignColumns: [documentos.id, documentos.empresaId],
    }),
    uniqueIndex('bajas_sin_cartera_ingreso_vigente_unico')
      .on(t.documentoId)
      .where(sql`${t.forma} = 'ingreso_a_cartera' and ${t.estado} = 'vigente'`),
    index('bajas_sin_cartera_documento_idx').on(t.empresaId, t.documentoId),
    politicaPorEmpresa(),
  ],
);
