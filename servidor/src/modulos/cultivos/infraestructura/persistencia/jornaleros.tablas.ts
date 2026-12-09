import { sql } from 'drizzle-orm';
import { boolean, check, index, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';

/** Los jornaleros de cada empresa; la seguridad por empresa (RLS) oculta las de otras. */
export const jornaleros = esquemaCultivos.table(
  'jornaleros',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    dpi: text(),
    /** Llave simple: `terceros` es de la cuenta y no tiene único con la empresa; el caso de uso lo lee por su RLS. */
    terceroId: uuid().references(() => terceros.id),
    afiliadoIgss: boolean().default(false).notNull(),
    numeroDeAfiliacion: text(),
    activo: boolean().default(true).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    // Un mismo DPI no se repite en la empresa; los jornaleros sin DPI pueden ser varios.
    uniqueIndex('jornaleros_dpi_unico')
      .on(t.empresaId, t.dpi)
      .where(sql`${t.dpi} is not null`),
    index('jornaleros_empresa_activo_idx').on(t.empresaId, t.activo),
    index('jornaleros_tercero_idx')
      .on(t.terceroId)
      .where(sql`${t.terceroId} is not null`),
    // Destino de la llave compuesta de los renglones de las labores.
    unique('jornaleros_id_empresa_unico').on(t.id, t.empresaId),
    check('jornaleros_afiliacion_valida', sql`${t.numeroDeAfiliacion} is null or ${t.afiliadoIgss}`),
    politicaPorEmpresa(),
  ],
);
