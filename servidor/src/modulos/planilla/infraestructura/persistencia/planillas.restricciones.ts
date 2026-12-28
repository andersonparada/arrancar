import { sql } from 'drizzle-orm';
import { check, index, unique, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { ESTADOS_DE_PLANILLA, TIPOS_DE_PLANILLA } from '../../dominio/datos-de-planilla.js';

type Columnas = Record<
  | 'empresaId'
  | 'anio'
  | 'numero'
  | 'grupoDePagoId'
  | 'tipo'
  | 'complementaA'
  | 'desde'
  | 'hasta'
  | 'mesDeSeguridadSocial'
  | 'fechaDePago'
  | 'fechaDeDevengo'
  | 'periodoDePrestacion'
  | 'estado'
  | 'calculadaPor'
  | 'aprobadaPor'
  | 'aprobadaPorLaMismaPersona'
  | 'anuladaPor'
  | 'anuladaEn'
  | 'fechaDeAnulacion'
  | 'motivoDeAnulacion'
  | 'motivoBajoMinimo'
  | 'motivoSinDocumento'
  | 'totalDevengado'
  | 'totalDescuentos'
  | 'totalNeto'
  | 'totalAportes'
  | 'totalProvisiones',
  AnyPgColumn
>;

const lista = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

/** Únicos e índices: el correlativo, una ordinaria por grupo y período, y las consultas por grupo y por mes de IGSS. */
export function indicesDePlanilla(t: Columnas) {
  return [
    unique('planillas_numero_unico').on(t.empresaId, t.anio, t.numero),
    uniqueIndex('planillas_ordinaria_por_periodo')
      .on(t.empresaId, t.grupoDePagoId, t.desde)
      .where(sql`${t.tipo} = 'ordinaria' and ${t.estado} <> 'anulada'`),
    /** Una sola especial de Bono 14 o aguinaldo sin aprobar por grupo y período; aprobada, puede venir un complemento. */
    uniqueIndex('planillas_prestacion_sin_aprobar')
      .on(t.empresaId, t.grupoDePagoId, t.tipo, t.periodoDePrestacion)
      .where(sql`${t.periodoDePrestacion} is not null and ${t.estado} in ('borrador', 'calculada')`),
    index('planillas_grupo_idx').on(t.grupoDePagoId, t.desde),
    index('planillas_mes_idx').on(t.mesDeSeguridadSocial),
  ];
}

/** Las reglas de forma de una planilla; el dominio y Zod las repiten para dar mensajes claros. */
export function reglasDePlanilla(t: Columnas) {
  return [
    check('planillas_tipo_valido', sql`${t.tipo} in (${lista(TIPOS_DE_PLANILLA)})`),
    check('planillas_estado_valido', sql`${t.estado} in (${lista(ESTADOS_DE_PLANILLA)})`),
    check('planillas_complementa_a', sql`(${t.tipo} = 'complementaria') = (${t.complementaA} is not null)`),
    ...reglasDePrestacion(t),
    check('planillas_periodo_valido', sql`${t.hasta} >= ${t.desde} and ${t.hasta} - ${t.desde} <= 30`),
    check('planillas_mes_primer_dia', sql`extract(day from ${t.mesDeSeguridadSocial}) = 1`),
    check('planillas_totales_no_negativos', totalesNoNegativos(t)),
    check(
      'planillas_motivos_validos',
      sql`(${t.motivoSinDocumento} is null or char_length(${t.motivoSinDocumento}) between 10 and 300) and (${t.motivoBajoMinimo} is null or char_length(${t.motivoBajoMinimo}) between 10 and 300)`,
    ),
    check(
      'planillas_misma_persona',
      sql`${t.aprobadaPor} is null or ${t.aprobadaPor} <> ${t.calculadaPor} or ${t.aprobadaPorLaMismaPersona}`,
    ),
    check(
      'planillas_anulacion_completa',
      sql`(${t.anuladaPor} is null) = (${t.anuladaEn} is null) and (${t.anuladaPor} is null) = (${t.fechaDeAnulacion} is null) and (${t.anuladaPor} is null) = (${t.motivoDeAnulacion} is null)`,
    ),
  ];
}

/** La de Bono 14 o aguinaldo dice su período y cabe en un solo día; las demás no llevan período. */
function reglasDePrestacion(t: Columnas) {
  const periodo = t.periodoDePrestacion;
  return [
    check('planillas_prestacion_completa', sql`(${t.tipo} in ('aguinaldo', 'bono_14')) = (${periodo} is not null)`),
    check(
      'planillas_prestacion_valida',
      sql`${periodo} is null or (extract(day from ${periodo}) = 1 and extract(month from ${periodo}) = case ${t.tipo} when 'bono_14' then 7 else 12 end and ${t.desde} = ${t.hasta} and ${t.fechaDePago} = ${t.desde} and ${t.fechaDeDevengo} = ${t.desde} and (${t.tipo} <> 'bono_14' or ${t.desde} >= ${periodo} + interval '1 year'))`,
    ),
  ];
}

function totalesNoNegativos(t: Columnas) {
  return sql`${t.totalDevengado} >= 0 and ${t.totalDescuentos} >= 0 and ${t.totalNeto} >= 0 and ${t.totalAportes} >= 0 and ${t.totalProvisiones} >= 0`;
}
