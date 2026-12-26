import { sql } from 'drizzle-orm';
import { check, index, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { enSql } from '../../../core/base-datos/restricciones.js';
import * as datos from '../../dominio/dias-de-cuadrilla/datos-del-dia.js';

type Columnas = Record<
  | 'empresaId'
  | 'diaId'
  | 'asistenciaId'
  | 'causa'
  | 'estado'
  | 'atencion'
  | 'atendidaEn'
  | 'atendidaPor'
  | 'motivo'
  | 'novedadId'
  | 'vigente',
  AnyPgColumn
>;

const reglasDeAtencion = (t: Columnas) => [
  check(
    'revisiones_del_dia_atencion_completa',
    sql`(${t.estado} = 'atendida') = (${t.atencion} is not null) and (${t.atencion} is null) = (${t.atendidaEn} is null) and (${t.atencion} is null) = (${t.atendidaPor} is null) and (${t.atencion} is null) = (${t.motivo} is null) and (${t.atencion} is null) = (${t.novedadId} is null) and (${t.motivo} is null or char_length(${t.motivo}) between 10 and 300)`,
  ),
  check(
    'revisiones_del_dia_atencion_segun_causa',
    sql`${t.atencion} is null or ${t.atencion} = 'pagada_aparte' or (${t.atencion} = 'pagada_con_recargo' and ${t.causa} = 'descanso_o_asueto') or (${t.atencion} = 'pagada_como_extra' and ${t.causa} in ('horas_sobre_el_maximo', 'horas_en_labor_peligrosa', 'horas_antes_del_limite'))`,
  ),
];

export const reglasDeRevision = (t: Columnas) => [
  uniqueIndex('revisiones_del_dia_unica')
    .on(t.asistenciaId, t.causa)
    .where(sql`${t.vigente}`),
  uniqueIndex('revisiones_del_dia_novedad_unica')
    .on(t.novedadId)
    .where(sql`${t.vigente} and ${t.novedadId} is not null`),
  index('revisiones_del_dia_pendientes_idx')
    .on(t.empresaId, t.diaId)
    .where(sql`${t.vigente} and ${t.estado} = 'pendiente'`),
  check('revisiones_del_dia_causa_valida', sql`${t.causa} in (${enSql(datos.CAUSAS_DE_REVISION)})`),
  check(
    'revisiones_del_dia_estado_valido',
    sql`${t.estado} in (${enSql(datos.ESTADOS_DE_REVISION)}) and (${t.atencion} is null or ${t.atencion} in (${enSql(datos.ATENCIONES_DE_REVISION)}))`,
  ),
  ...reglasDeAtencion(t),
];
