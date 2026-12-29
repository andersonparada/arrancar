import { sql } from 'drizzle-orm';
import { check, index, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import {
  CLASES_DE_NOVEDAD,
  ESTADOS_DE_NOVEDAD,
  MOTIVOS_GUARDADOS,
  ORIGENES_DE_NOVEDAD,
  PAGOS_DE_VACACIONES,
} from '../../dominio/datos-de-novedad.js';

type Columnas = Record<
  | 'empresaId'
  | 'trabajadorId'
  | 'fecha'
  | 'clase'
  | 'motivoDeAusencia'
  | 'conceptoId'
  | 'diasHabiles'
  | 'esRecargoDeLaTarde'
  | 'pagoDeVacaciones'
  | 'cantidad'
  | 'monto'
  | 'periodoDePrestacion'
  | 'origen'
  | 'moduloDeOrigen'
  | 'documentoDeOrigenId'
  | 'asistenteId'
  | 'precio'
  | 'parteDelDia'
  | 'parteGarantizada'
  | 'asistenciaDelDiaId'
  | 'planillaId'
  | 'estado'
  | 'comunesAnuladas'
  | 'mananaAgregadaId'
  | 'grupoDePagoId',
  AnyPgColumn
>;

const lista = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

/** Los goces vigentes de una persona. */
const indiceDeGoces = (t: Columnas) =>
  index('novedades_goces_idx')
    .on(t.trabajadorId, t.fecha)
    .where(sql`${t.motivoDeAusencia} = 'vacaciones' and ${t.estado} = 'vigente'`);

/** La idempotencia de lo que llega de otro módulo y los índices de las consultas por persona, planilla y grupo. */
export function indicesDeNovedad(t: Columnas) {
  return [
    uniqueIndex('novedades_origen_unico')
      .on(t.empresaId, t.moduloDeOrigen, t.documentoDeOrigenId, t.trabajadorId, t.conceptoId)
      .where(sql`${t.estado} = 'vigente' and ${t.documentoDeOrigenId} is not null`),
    index('novedades_trabajador_idx').on(t.trabajadorId, t.fecha),
    index('novedades_grupo_idx').on(t.grupoDePagoId, t.fecha),
    index('novedades_de_descuentos_vigentes_idx')
      .on(t.empresaId, t.trabajadorId)
      .where(sql`${t.origen} = 'descuentos' and ${t.estado} = 'vigente'`),
    index('novedades_documento_de_origen_idx')
      .on(t.documentoDeOrigenId)
      .where(sql`${t.origen} = 'descuentos'`),
    index('novedades_asistente_idx')
      .on(t.asistenteId)
      .where(sql`${t.asistenteId} is not null`),
    index('novedades_asistencia_del_dia_idx')
      .on(t.asistenciaDelDiaId)
      .where(sql`${t.asistenciaDelDiaId} is not null`),
    indiceDeGoces(t),
    index('novedades_planilla_idx')
      .on(t.planillaId)
      .where(sql`${t.planillaId} is not null`),
  ];
}

/** Las reglas de forma de una novedad; el dominio y Zod las repiten para dar mensajes claros. */
export function reglasDeNovedad(t: Columnas) {
  return [
    check('novedades_clase_valida', sql`${t.clase} in (${lista(CLASES_DE_NOVEDAD)})`),
    check('novedades_origen_valido', sql`${t.origen} in (${lista(ORIGENES_DE_NOVEDAD)})`),
    check('novedades_estado_valido', sql`${t.estado} in (${lista(ESTADOS_DE_NOVEDAD)})`),
    check(
      'novedades_motivo_valido',
      sql`(${t.clase} = 'ausencia') = (${t.motivoDeAusencia} is not null) and (${t.motivoDeAusencia} is null or ${t.motivoDeAusencia} in (${lista(MOTIVOS_GUARDADOS)}))`,
    ),
    check('novedades_concepto_segun_clase', sql`(${t.clase} = 'ausencia') = (${t.conceptoId} is null)`),
    check(
      'novedades_cantidad_o_monto',
      sql`(${t.clase} = 'monto' and ${t.monto} is not null and ${t.monto} > 0 and ${t.cantidad} is null) or (${t.clase} <> 'monto' and ${t.cantidad} is not null and ${t.cantidad} > 0 and ${t.monto} is null)`,
    ),
    check(
      'novedades_periodo_de_prestacion_valido',
      sql`${t.periodoDePrestacion} is null or (${t.clase} = 'monto' and extract(day from ${t.periodoDePrestacion}) = 1 and extract(month from ${t.periodoDePrestacion}) in (7, 12))`,
    ),
    ...reglasDelGoce(t),
    ...reglasDeOrigen(t),
    ...reglasDelDia(t),
  ];
}

/** El goce de vacaciones: días calendario enteros (hasta 60) en `cantidad`, los hábiles y cómo se paga. */
function reglasDelGoce(t: Columnas) {
  const esGoce = sql`coalesce(${t.motivoDeAusencia} = 'vacaciones', false)`;
  return [
    check(
      'novedades_goce_completo',
      sql`(${t.diasHabiles} is not null) = ${esGoce} and (${t.pagoDeVacaciones} is not null) = ${esGoce}`,
    ),
    check(
      'novedades_pago_de_vacaciones_valido',
      sql`${t.pagoDeVacaciones} is null or ${t.pagoDeVacaciones} in (${lista(PAGOS_DE_VACACIONES)})`,
    ),
    check(
      'novedades_dias_del_goce_validos',
      sql`not ${esGoce} or (${t.cantidad} between 1 and 60 and ${t.cantidad} = trunc(${t.cantidad}) and ${t.diasHabiles} between 0 and ${t.cantidad})`,
    ),
  ];
}

/** De dónde viene la novedad: su documento y, si es de una cuadrilla, su asistente. */
function reglasDeOrigen(t: Columnas) {
  return [
    check(
      'novedades_reemplazo_solo_en_recargo',
      sql`${t.clase} = 'horas_en_descanso_o_asueto' or (${t.comunesAnuladas} is null and ${t.mananaAgregadaId} is null)`,
    ),
    check(
      'novedades_de_cuadrilla_validas',
      sql`(${t.origen} = 'cuadrilla') = (${t.asistenteId} is not null) and (${t.origen} <> 'cuadrilla' or ${t.clase} in ('dias', 'unidades'))`,
    ),
    check(
      'novedades_origen_completo',
      sql`(${t.moduloDeOrigen} is null) = (${t.documentoDeOrigenId} is null) and ((${t.origen} = 'manual') = (${t.moduloDeOrigen} is null))`,
    ),
  ];
}

/** Lo que solo trae lo que nace de El día de la cuadrilla (PL-DIA). Nulo significa «como siempre». */
function reglasDelDia(t: Columnas) {
  return [
    check(
      'novedades_precio_valido',
      sql`${t.precio} is null or (${t.precio} > 0 and ((${t.origen} = 'dia_de_cuadrilla' and ${t.clase} in ('dias', 'horas', 'horas_ordinarias', 'unidades', 'horas_en_descanso_o_asueto')) or (${t.origen} = 'manual' and ${t.clase} = 'horas_en_descanso_o_asueto')))`,
    ),
    check(
      'novedades_parte_del_dia_valida',
      sql`${t.parteDelDia} is null or (${t.parteDelDia} between 0 and 1 and ${t.clase} in ('unidades', 'horas_ordinarias'))`,
    ),
    check('novedades_respuesta_solo_en_monto', sql`${t.esRecargoDeLaTarde} is null or ${t.clase} = 'monto'`),
    check(
      'novedades_parte_garantizada_valida',
      sql`${t.parteGarantizada} is null or ${t.parteGarantizada} between 0 and 1`,
    ),
    check('novedades_del_dia_validas', sql`(${t.origen} = 'dia_de_cuadrilla') = (${t.asistenciaDelDiaId} is not null)`),
    check(
      'novedades_horas_ordinarias_del_dia',
      sql`${t.clase} <> 'horas_ordinarias' or ${t.origen} = 'dia_de_cuadrilla'`,
    ),
  ];
}
