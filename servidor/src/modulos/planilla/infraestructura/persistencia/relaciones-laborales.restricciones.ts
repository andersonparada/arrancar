import { sql } from 'drizzle-orm';
import { check, index, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { CAUSAS_DE_FIN } from '../../dominio/datos-de-relacion.js';

/** Lista del check de la causa, armada desde el dominio (constantes del código, no entrada del usuario). */
const CAUSAS_EN_SQL = CAUSAS_DE_FIN.map((causa) => `'${causa}'`).join(', ');

type Columnas = Record<
  | 'empresaId'
  | 'trabajadorId'
  | 'fechaDeInicio'
  | 'fechaDeFin'
  | 'tipoDeContrato'
  | 'fechaDeFinEstimada'
  | 'causaDeFin'
  | 'renunciaRatificadaEn'
  | 'actaDeRatificacion'
  | 'antiguedadDesde'
  | 'modalidadDelPlazo'
  | 'descripcionDelHecho'
  | 'contratoEscrito'
  | 'fechaDeCelebracion'
  | 'fechaDeEnvioADgt'
  | 'constanciaVerbalEntregadaEn',
  AnyPgColumn
>;

/** Índices y reglas de forma de una relación laboral; el dominio y Zod las repiten para dar mensajes claros. */
export function reglasDeRelacion(t: Columnas) {
  return [
    index('relaciones_laborales_trabajador_idx').on(t.trabajadorId),
    /** Recorre la cadena de relaciones de una persona en orden (la exclusión gist solo sirve para `=` y `&&`). */
    index('relaciones_laborales_cadena_idx').on(t.trabajadorId, t.fechaDeInicio),
    index('relaciones_laborales_vencimiento_idx')
      .on(t.empresaId, t.fechaDeFinEstimada)
      .where(sql`${t.fechaDeFin} is null`),
    check('relaciones_laborales_fin_valido', sql`${t.fechaDeFin} is null or ${t.fechaDeFin} >= ${t.fechaDeInicio}`),
    check(
      'relaciones_laborales_contrato_valido',
      sql`${t.tipoDeContrato} in ('indefinido', 'plazo_fijo', 'obra_determinada')`,
    ),
    check(
      'relaciones_laborales_fin_estimado_valido',
      sql`(${t.tipoDeContrato} = 'indefinido') = (${t.fechaDeFinEstimada} is null) and (${t.fechaDeFinEstimada} is null or ${t.fechaDeFinEstimada} >= ${t.fechaDeInicio})`,
    ),
    check(
      'relaciones_laborales_causa_valida',
      sql`(${t.fechaDeFin} is null) = (${t.causaDeFin} is null) and (${t.causaDeFin} is null or ${t.causaDeFin} in (${sql.raw(CAUSAS_EN_SQL)}))`,
    ),
    reglaDeRatificacion(t),
    ...reglasDeContrato(t),
  ];
}

/** La ratificación de la renuncia: fecha y acta juntas, y solo con renuncia o mutuo acuerdo. */
function reglaDeRatificacion(t: Columnas) {
  return check(
    'relaciones_laborales_ratificacion_valida',
    sql`(${t.renunciaRatificadaEn} is null) = (${t.actaDeRatificacion} is null) and (${t.actaDeRatificacion} is null or (${t.causaDeFin} in ('renuncia', 'mutuo_acuerdo') and char_length(${t.actaDeRatificacion}) between 1 and 60))`,
  );
}

/** Modalidad del plazo, hecho, antigüedad y los datos del contrato escrito o verbal (§23.3 y §23.7.5). */
function reglasDeContrato(t: Columnas) {
  return [
    check(
      'relaciones_laborales_modalidad_valida',
      sql`(${t.tipoDeContrato} = 'plazo_fijo') = (${t.modalidadDelPlazo} is not null) and (${t.modalidadDelPlazo} is null or ${t.modalidadDelPlazo} in ('fecha', 'hecho'))`,
    ),
    check(
      'relaciones_laborales_hecho_valido',
      sql`coalesce(${t.modalidadDelPlazo} = 'hecho', false) = (${t.descripcionDelHecho} is not null) and (${t.descripcionDelHecho} is null or char_length(${t.descripcionDelHecho}) between 10 and 300)`,
    ),
    check('relaciones_laborales_antiguedad_valida', sql`${t.antiguedadDesde} <= ${t.fechaDeInicio}`),
    check('relaciones_laborales_celebracion_valida', sql`${t.contratoEscrito} = (${t.fechaDeCelebracion} is not null)`),
    check('relaciones_laborales_envio_a_dgt_valido', sql`${t.fechaDeEnvioADgt} is null or ${t.contratoEscrito}`),
    check(
      'relaciones_laborales_constancia_valida',
      sql`${t.constanciaVerbalEntregadaEn} is null or not ${t.contratoEscrito}`,
    ),
  ];
}
