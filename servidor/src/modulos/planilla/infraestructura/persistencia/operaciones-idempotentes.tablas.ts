import { jsonb, primaryKey, text, uuid } from 'drizzle-orm/pg-core';
import { autoria, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

/**
 * Lo que respondieron las operaciones que se pueden repetir sin efecto doble (alta rápida, aplicar un puesto, abrir un retiro y pagar): si el
 * cliente reintenta con la misma clave, recibe lo mismo en vez de dar de alta otra vez a las personas
 * (`docs/modulos/diseno-planilla.md` §11 y §21.5). Solo se agrega.
 */
export const operacionesIdempotentes = esquemaPlanilla.table(
  'operaciones_idempotentes',
  {
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    clave: uuid().notNull(),
    operacion: text().notNull(),
    resultado: jsonb().notNull(),
    /** Huella SHA-256 de lo enviado; nula: no se compara. */
    resumen: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [primaryKey({ columns: [t.empresaId, t.clave] }), politicaPorEmpresa()],
);
