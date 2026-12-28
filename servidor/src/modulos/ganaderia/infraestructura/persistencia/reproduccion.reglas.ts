import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { METODOS_DE_DIAGNOSTICO } from '../../dominio/diagnostico.js';
import { MOTIVOS_DE_CIERRE_DE_LACTANCIA } from '../../dominio/lactancia.js';
import { ESTADOS_DE_PARTO, TIPOS_DE_PARTO } from '../../dominio/parto.js';
import { TIPOS_DE_SERVICIO } from '../../dominio/servicio.js';

/** Las columnas de la tabla que se revisa (la tabla se pasa a sí misma). */
type Columnas = Record<string, AnyPgColumn>;

/** Formas y listas del servicio (§5.12): el toro es propio o ajeno, no los dos. */
export const reglasDeServicio = (t: Columnas) => [
  check('servicios_tipo_valido', sql`${t.tipo} in (${enSql(TIPOS_DE_SERVICIO)})`),
  check('servicios_toro_unico', sql`${t.toroId} is null or ${t.toroExterno} is null`),
  check('servicios_toro_externo_largo', textoRecortado(t.toroExterno!, 120)),
  check('servicios_responsable_largo', textoRecortado(t.responsable!, 120)),
];

/** Formas, listas y coherencia del diagnóstico (§5.12): solo la preñada lleva días de gestación y fecha probable. */
export const reglasDeDiagnostico = (t: Columnas) => [
  check('diagnosticos_metodo_valido', sql`${t.metodo} in (${enSql(METODOS_DE_DIAGNOSTICO)})`),
  check('diagnosticos_resultado_valido', sql`${t.resultado} in ('prenada', 'vacia', 'dudosa')`),
  check(
    'diagnosticos_dias_de_gestacion_rango',
    sql`${t.diasDeGestacion} is null or ${t.diasDeGestacion} between 0 and 300`,
  ),
  check('diagnosticos_dias_con_prenez', sql`(${t.resultado} = 'prenada') = (${t.diasDeGestacion} is not null)`),
  check(
    'diagnosticos_fecha_probable_con_prenez',
    sql`(${t.resultado} = 'prenada') = (${t.fechaProbableDeParto} is not null)`,
  ),
];

/** Listas, conteos de crías y coherencia del parto (§5.12); el máximo por especie lo aplica el dominio. */
export const reglasDeParto = (t: Columnas) => [
  check('partos_tipo_valido', sql`${t.tipo} in (${enSql(TIPOS_DE_PARTO)})`),
  check('partos_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DE_PARTO)})`),
  check('partos_crias_vivas_rango', sql`${t.criasVivas} between 0 and 30`),
  check('partos_crias_muertas_rango', sql`${t.criasMuertas} between 0 and 30`),
  check('partos_crias_momificadas_rango', sql`${t.criasMomificadas} between 0 and 30`),
  check('partos_sin_vivas_si_se_perdio', sql`${t.tipo} not in ('aborto', 'nacido_muerto') or ${t.criasVivas} = 0`),
  check('partos_lote_de_crias_con_vivas', sql`${t.loteDeCriasId} is null or ${t.criasVivas} > 0`),
  check('partos_con_crias', sql`${t.tipo} = 'aborto' or ${t.criasVivas} + ${t.criasMuertas} >= 1`),
  check(
    'partos_anulacion_completa',
    sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null) and (${t.anuladoEn} is not null) = (${t.anuladoPor} is not null) and (${t.anuladoPor} is not null) = (${t.motivoDeAnulacion} is not null)`,
  ),
  check(
    'partos_motivo_de_anulacion_rango',
    sql`${t.motivoDeAnulacion} is null or char_length(${t.motivoDeAnulacion}) between 1 and 300`,
  ),
];

/** Vigencia y cierre de la lactancia: se cierra con fecha y motivo, o no se cierra. */
export const reglasDeLactancia = (t: Columnas) => [
  check('lactancias_vigencia', sql`${t.hasta} is null or ${t.hasta} >= ${t.desde}`),
  check('lactancias_cierre_con_fecha', sql`(${t.hasta} is null) = (${t.motivoDeCierre} is null)`),
  check(
    'lactancias_motivo_valido',
    sql`${t.motivoDeCierre} is null or ${t.motivoDeCierre} in (${enSql(MOTIVOS_DE_CIERRE_DE_LACTANCIA)})`,
  ),
];
