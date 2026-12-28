import { sql } from 'drizzle-orm';
import {
  boolean,
  type AnyPgColumn,
  check,
  date,
  foreignKey,
  index,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcanceOpcional } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { RepeticionDeAsueto } from '../../dominio/asueto-de-empresa.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

/** Sin localidad: rige en todas. Con ella, la llave compuesta con la empresa la ata a una localidad de la misma empresa. */
const SIN_LOCALIDAD = sql`'00000000-0000-0000-0000-000000000000'::uuid`;

const localidadONinguna = (columna: AnyPgColumn) => sql`coalesce(${columna}, ${SIN_LOCALIDAD})`;

type TablaDeAsuetos = {
  [C in 'nombre' | 'repeticion' | 'mes' | 'dia' | 'fecha']: AnyPgColumn;
};

const comprobaciones = (t: TablaDeAsuetos) => [
  check('asuetos_de_empresa_nombre_valido', sql`char_length(trim(${t.nombre})) between 1 and 80`),
  check('asuetos_de_empresa_repeticion_valida', sql`${t.repeticion} in ('anual', 'unica')`),
  check(
    'asuetos_de_empresa_dia_del_anio',
    sql`(${t.repeticion} = 'anual') = (${t.mes} is not null and ${t.dia} is not null)`,
  ),
  check('asuetos_de_empresa_mes_y_dia_validos', sql`${t.mes} between 1 and 12 and ${t.dia} between 1 and 31`),
  check('asuetos_de_empresa_fecha_de_una_vez', sql`(${t.repeticion} = 'unica') = (${t.fecha} is not null)`),
];

/**
 * Los asuetos que la empresa concede por su cuenta, de todas sus localidades o de una
 * (`docs/modulos/diseno-planilla.md` §23, PL-1b). Además de la seguridad por empresa (RLS), con localidad solo los ve
 * quien ve esa localidad. Los activos no se repiten: un asueto anual por día del año y localidad, y uno de fecha
 * concreta por fecha y localidad.
 */
export const asuetosDeEmpresa = esquemaPlanilla.table(
  'asuetos_de_empresa',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    localidadId: uuid(),
    nombre: text().notNull(),
    repeticion: text().$type<RepeticionDeAsueto>().notNull(),
    mes: smallint(),
    dia: smallint(),
    fecha: date({ mode: 'string' }),
    medioDia: boolean().default(false).notNull(),
    activo: boolean().default(true).notNull(),
    /** Solo en uno inactivado que ya se usó: sigue valiendo para las fechas anteriores a esta. */
    inactivoDesde: date({ mode: 'string' }),
    /** Desde cuándo concede lo que hoy dice (lo llena la base al cambiar cuándo o dónde); nulo: desde que se creó. */
    concedidoEn: timestamp({ withTimezone: true }),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'asuetos_de_empresa_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    index('asuetos_de_empresa_localidad_idx')
      .on(t.empresaId, t.localidadId)
      .where(sql`${t.localidadId} is not null`),
    uniqueIndex('asuetos_de_empresa_anual_unico')
      .on(t.empresaId, localidadONinguna(t.localidadId), t.mes, t.dia)
      .where(sql`${t.repeticion} = 'anual' and ${t.activo}`),
    uniqueIndex('asuetos_de_empresa_fecha_unica')
      .on(t.empresaId, localidadONinguna(t.localidadId), t.fecha)
      .where(sql`${t.repeticion} = 'unica' and ${t.activo}`),
    ...comprobaciones(t),
    politicaPorEmpresa(),
    politicaPorAlcanceOpcional(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);
