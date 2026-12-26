import { sql } from 'drizzle-orm';
import { check, foreignKey, index, unique, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import * as datos from '../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import { cuadrillas } from './cuadrillas.tablas.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

type Columnas<Nombre extends string> = Record<Nombre, AnyPgColumn>;

/** Lo que toda fila hija copia de su día para que se vea entera o no se vea (§7). */
export type ColumnasDeUbicacion = Columnas<'diaId' | 'empresaId' | 'localidadId' | 'grupoDePagoId'>;

export const llaveAlDia = <Dia extends Columnas<'id' | 'empresaId' | 'localidadId' | 'grupoDePagoId'>>(
  nombre: string,
  t: ColumnasDeUbicacion,
  dia: Dia,
) =>
  foreignKey({
    name: nombre,
    columns: [t.diaId, t.empresaId, t.localidadId, t.grupoDePagoId],
    foreignColumns: [dia.id, dia.empresaId, dia.localidadId, dia.grupoDePagoId],
  });

type ColumnasDeDia = Columnas<
  | 'id'
  | 'empresaId'
  | 'cuadrillaId'
  | 'localidadId'
  | 'grupoDePagoId'
  | 'fecha'
  | 'version'
  | 'observaciones'
  | 'horasDelDiaCorto'
  | 'estado'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion'
>;

const llavesDeDia = (t: ColumnasDeDia) => [
  foreignKey({
    name: 'dias_de_cuadrilla_cuadrilla_fk',
    columns: [t.cuadrillaId, t.empresaId],
    foreignColumns: [cuadrillas.id, cuadrillas.empresaId],
  }),
  foreignKey({
    name: 'dias_de_cuadrilla_localidad_fk',
    columns: [t.localidadId, t.empresaId],
    foreignColumns: [localidades.id, localidades.empresaId],
  }),
  foreignKey({
    name: 'dias_de_cuadrilla_grupo_fk',
    columns: [t.grupoDePagoId, t.empresaId],
    foreignColumns: [gruposDePago.id, gruposDePago.empresaId],
  }),
];

export const reglasDeDia = (t: ColumnasDeDia) => [
  unique('dias_de_cuadrilla_id_empresa_unico').on(t.id, t.empresaId),
  unique('dias_de_cuadrilla_alcance_unico').on(t.id, t.empresaId, t.localidadId, t.grupoDePagoId),
  uniqueIndex('dias_de_cuadrilla_unico')
    .on(t.cuadrillaId, t.localidadId, t.fecha)
    .where(sql`${t.estado} = 'vigente'`),
  index('dias_de_cuadrilla_fecha_idx').on(t.empresaId, t.fecha),
  index('dias_de_cuadrilla_grupo_idx').on(t.grupoDePagoId, t.fecha),
  ...llavesDeDia(t),
  check('dias_de_cuadrilla_version_valida', sql`${t.version} >= 1`),
  check('dias_de_cuadrilla_observaciones_validas', textoRecortado(t.observaciones, 300)),
  check('dias_de_cuadrilla_horas_del_dia_corto_validas', sql`${t.horasDelDiaCorto} > 0 and ${t.horasDelDiaCorto} < 8`),
  check('dias_de_cuadrilla_estado_valido', sql`${t.estado} in (${enSql(datos.ESTADOS_DE_DIA)})`),
  check(
    'dias_de_cuadrilla_anulacion_completa',
    sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null) and (${t.anuladoEn} is null) = (${t.anuladoPor} is null) and (${t.anuladoEn} is null) = (${t.motivoDeAnulacion} is null) and (${t.motivoDeAnulacion} is null or char_length(${t.motivoDeAnulacion}) between 1 and 300)`,
  ),
];

type ColumnasDeAsistencia = ColumnasDeUbicacion &
  Columnas<
    | 'id'
    | 'trabajadorId'
    | 'situacion'
    | 'parte'
    | 'causaDelDiaIncompleto'
    | 'horas'
    | 'horasExtra'
    | 'sinTrabajoAsignado'
    | 'parteDeLaJornada'
    | 'vigente'
  >;

const reglasDeHoras = (t: ColumnasDeAsistencia) => [
  check(
    'asistencias_del_dia_horas_validas',
    sql`(${t.horas} is null or (${t.horas} > 0 and ${t.horas} <= 24 and ${t.situacion} = 'presente')) and (${t.horasExtra} is null or (${t.horasExtra} > 0 and ${t.horasExtra} <= 24 and ${t.situacion} = 'presente'))`,
  ),
  check(
    'asistencias_del_dia_sin_trabajo_valido',
    sql`not ${t.sinTrabajoAsignado} or (${t.situacion} = 'presente' and ${t.parte} = 1)`,
  ),
];

const reglasDeSituacion = (t: ColumnasDeAsistencia) => [
  check('asistencias_del_dia_situacion_valida', sql`${t.situacion} in (${enSql(datos.SITUACIONES_DEL_DIA)})`),
  check(
    'asistencias_del_dia_parte_valida',
    sql`(${t.situacion} = 'presente') = (${t.parte} > 0) and ${t.parte} >= 0 and ${t.parte} <= 1`,
  ),
  check(
    'asistencias_del_dia_causa_valida',
    sql`(${t.causaDelDiaIncompleto} is null or ${t.causaDelDiaIncompleto} in (${enSql(datos.CAUSAS_DEL_DIA_INCOMPLETO)})) and case when ${t.causaDelDiaIncompleto} = 'horario_normal' and ${t.parte} = 1 then ${t.situacion} = 'presente' and ${t.parteDeLaJornada} is not null else (${t.situacion} = 'presente' and ${t.parte} < 1) = (${t.causaDelDiaIncompleto} is not null) end`,
  ),
  check(
    'asistencias_del_dia_parte_de_la_jornada_valida',
    sql`${t.parteDeLaJornada} is null or (${t.parteDeLaJornada} > 0 and ${t.parteDeLaJornada} < 1 and ${t.situacion} = 'presente')`,
  ),
];

export const reglasDeAsistencia = (t: ColumnasDeAsistencia) => [
  unique('asistencias_del_dia_id_empresa_unico').on(t.id, t.empresaId),
  unique('asistencias_del_dia_persona_del_dia_unico').on(t.id, t.diaId, t.trabajadorId, t.empresaId),
  unique('asistencias_del_dia_persona_de_la_novedad_unico').on(t.id, t.trabajadorId, t.empresaId),
  uniqueIndex('asistencias_del_dia_persona_unica')
    .on(t.diaId, t.trabajadorId)
    .where(sql`${t.vigente}`),
  index('asistencias_del_dia_trabajador_idx')
    .on(t.trabajadorId, t.diaId)
    .where(sql`${t.vigente}`),
  foreignKey({
    name: 'asistencias_del_dia_trabajador_fk',
    columns: [t.trabajadorId, t.empresaId],
    foreignColumns: [trabajadores.id, trabajadores.empresaId],
  }),
  ...reglasDeSituacion(t),
  ...reglasDeHoras(t),
];
