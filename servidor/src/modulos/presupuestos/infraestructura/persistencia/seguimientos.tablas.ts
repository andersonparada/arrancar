import { sql } from 'drizzle-orm';
import { boolean, check, date, foreignKey, index, numeric, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ACCIONES_DE_SEGUIMIENTO, type AccionDeSeguimiento } from '../../dominio/dinero/seguimiento.js';
import { esquemaPresupuestos } from './esquema.tablas.js';
import { renglones } from './renglones.tablas.js';

const enSql = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

/** Lo que la persona dice de lo previsto («Ya se hizo», mover, quitar). No cambia el presupuesto. */
export const seguimientos = esquemaPresupuestos.table(
  'seguimientos_de_lo_previsto',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    renglonId: uuid().notNull(),
    accion: text().$type<AccionDeSeguimiento>().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    /** El mes del renglón del que sale lo marcado. */
    mesOrigen: date().notNull(),
    mesNuevo: date(),
    /** Falso al deshacerlo: no se borra. */
    vigente: boolean().default(true).notNull(),
    claveDeIdempotencia: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'seguimientos_renglon_fk',
      columns: [t.renglonId, t.empresaId],
      foreignColumns: [renglones.id, renglones.empresaId],
    }).onDelete('cascade'),
    index('seguimientos_empresa_idx').on(t.empresaId),
    index('seguimientos_renglon_idx').on(t.renglonId),
    uniqueIndex('seguimientos_idempotencia_unica')
      .on(t.empresaId, t.claveDeIdempotencia)
      .where(sql`${t.claveDeIdempotencia} is not null`),
    check('seguimientos_accion_valida', sql`${t.accion} in (${enSql(ACCIONES_DE_SEGUIMIENTO)})`),
    check('seguimientos_monto_positivo', sql`${t.monto} > 0`),
    check('seguimientos_mes_origen', sql`extract(day from ${t.mesOrigen}) = 1`),
    check(
      'seguimientos_mes_nuevo',
      sql`(${t.accion} = 'mover') = (${t.mesNuevo} is not null) and (${t.mesNuevo} is null or extract(day from ${t.mesNuevo}) = 1)`,
    ),
    politicaPorEmpresa(),
  ],
);
