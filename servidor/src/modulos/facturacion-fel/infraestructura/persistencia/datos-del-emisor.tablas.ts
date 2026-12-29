import { sql } from 'drizzle-orm';
import { boolean, check, date, index, text, unique, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { esquemaFacturacionFel } from './esquema.tablas.js';

/** Lo del emisor que no existe en otra parte: NIT, razón social, régimen y establecimientos ya están. */
export const datosDelEmisor = esquemaFacturacionFel.table(
  'datos_del_emisor',
  {
    empresaId: uuid()
      .primaryKey()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    esDePractica: boolean().notNull().default(false),
    correoDeCopia: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    /** Las conexiones apuntan aquí: una empresa de práctica solo tiene conexiones de práctica. */
    unique('datos_del_emisor_practica_unico').on(t.empresaId, t.esDePractica),
    check('datos_del_emisor_correo', sql`char_length(${t.correoDeCopia}) between 1 and 254`),
    politicaPorEmpresa(),
  ],
);

/**
 * Historial de resoluciones de la SAT que cambian las frases de la factura. No se borran: se cierran. Que dos de la
 * misma clase no se crucen lo garantiza una restricción de exclusión (migración aparte).
 */
export const resolucionesFiscales = esquemaFacturacionFel.table(
  'resoluciones_fiscales',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    clase: text().notNull(),
    numero: text().notNull(),
    fecha: date().notNull(),
    vigenteDesde: date().notNull(),
    vigenteHasta: date(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    index('resoluciones_fiscales_empresa_idx').on(t.empresaId),
    check('resoluciones_fiscales_clase', sql`${t.clase} in ('pago_directo_isr', 'exencion_de_isr')`),
    check('resoluciones_fiscales_numero', sql`char_length(${t.numero}) between 4 and 50`),
    check('resoluciones_fiscales_vigencia', sql`${t.vigenteHasta} >= ${t.vigenteDesde}`),
    politicaPorEmpresa(),
  ],
);
