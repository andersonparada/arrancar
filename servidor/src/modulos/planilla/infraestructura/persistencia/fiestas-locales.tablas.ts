import { sql } from 'drizzle-orm';
import { boolean, check, date, foreignKey, index, smallint, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { RepeticionDeFiesta } from '../../dominio/fiesta-local.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

/**
 * La fiesta de cada localidad (Código de Trabajo, art. 127), que la planilla paga como asueto
 * (`docs/modulos/diseno-planilla.md` §5.3c). Además de la seguridad por empresa (RLS), cada usuario solo ve las de
 * las localidades que ve. Una fiesta anual por localidad; una de fecha concreta por localidad y fecha.
 */
export const fiestasLocales = esquemaPlanilla.table(
  'fiestas_locales',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    localidadId: uuid().notNull(),
    nombre: text().notNull(),
    repeticion: text().$type<RepeticionDeFiesta>().notNull(),
    mes: smallint(),
    dia: smallint(),
    fecha: date({ mode: 'string' }),
    medioDia: boolean().default(false).notNull(),
    activo: boolean().default(true).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'fiestas_locales_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    index('fiestas_locales_localidad_idx').on(t.empresaId, t.localidadId),
    uniqueIndex('fiestas_locales_anual_unica')
      .on(t.empresaId, t.localidadId)
      .where(sql`${t.repeticion} = 'anual' and ${t.activo}`),
    uniqueIndex('fiestas_locales_fecha_unica')
      .on(t.empresaId, t.localidadId, t.fecha)
      .where(sql`${t.repeticion} = 'unica'`),
    check('fiestas_locales_nombre_valido', sql`char_length(trim(${t.nombre})) between 1 and 80`),
    check('fiestas_locales_repeticion_valida', sql`${t.repeticion} in ('anual', 'unica')`),
    check(
      'fiestas_locales_dia_del_anio',
      sql`(${t.repeticion} = 'anual') = (${t.mes} is not null and ${t.dia} is not null)`,
    ),
    check('fiestas_locales_mes_y_dia_validos', sql`${t.mes} between 1 and 12 and ${t.dia} between 1 and 31`),
    check('fiestas_locales_fecha_de_una_vez', sql`(${t.repeticion} = 'unica') = (${t.fecha} is not null)`),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);
