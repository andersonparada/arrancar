import { sql } from 'drizzle-orm';
import { check, unique, type AnyPgColumn } from 'drizzle-orm/pg-core';

type Columnas = Record<
  | 'empresaId'
  | 'estadoDeInscripcion'
  | 'fechaDeTramite'
  | 'numeroPatronal'
  | 'fechaDeInscripcion'
  | 'aplicaIrtra'
  | 'motivoSinIrtra'
  | 'aplicaIntecap'
  | 'motivoSinIntecap'
  | 'actividadPredeterminada'
  | 'libroDeSalariosAutorizacion',
  AnyPgColumn
>;

/** Un registro por empresa y las reglas de forma; el dominio y Zod las repiten para dar mensajes claros. */
export const reglasDeDatosPatronales = (t: Columnas) => [
  unique('datos_patronales_empresa_unica').on(t.empresaId),
  ...reglasDeLaInscripcion(t),
  ...reglasDelIrtra(t),
  ...reglasDelIntecapYLosTextos(t),
];

const reglasDeLaInscripcion = (t: Columnas) => [
  check('datos_patronales_estado_valido', sql`${t.estadoDeInscripcion} in ('inscrita', 'en_tramite', 'no_inscrita')`),
  check(
    'datos_patronales_fecha_de_tramite',
    sql`(${t.estadoDeInscripcion} <> 'en_tramite' or ${t.fechaDeTramite} is not null) and (${t.estadoDeInscripcion} <> 'no_inscrita' or ${t.fechaDeTramite} is null)`,
  ),
  check('datos_patronales_numero_valido', sql`${t.numeroPatronal} is null or ${t.numeroPatronal} ~ '^[0-9]{1,12}$'`),
  check(
    'datos_patronales_inscrita_completa',
    sql`${t.estadoDeInscripcion} <> 'inscrita' or (${t.numeroPatronal} is not null and ${t.fechaDeInscripcion} is not null)`,
  ),
];

const reglasDelIrtra = (t: Columnas) => [
  check('datos_patronales_motivo_sin_irtra', sql`${t.aplicaIrtra} or ${t.motivoSinIrtra} is not null`),
  check(
    'datos_patronales_motivo_sin_irtra_valido',
    sql`${t.motivoSinIrtra} is null or char_length(${t.motivoSinIrtra}) between 10 and 300`,
  ),
];

const reglasDelIntecapYLosTextos = (t: Columnas) => [
  check('datos_patronales_motivo_sin_intecap', sql`${t.aplicaIntecap} or ${t.motivoSinIntecap} is not null`),
  check(
    'datos_patronales_motivo_valido',
    sql`${t.motivoSinIntecap} is null or char_length(${t.motivoSinIntecap}) between 10 and 300`,
  ),
  check(
    'datos_patronales_actividad_valida',
    sql`${t.actividadPredeterminada} in ('agricola', 'no_agricola', 'exportadora_maquila')`,
  ),
  check(
    'datos_patronales_libro_valido',
    sql`${t.libroDeSalariosAutorizacion} is null or char_length(${t.libroDeSalariosAutorizacion}) between 1 and 60`,
  ),
];
