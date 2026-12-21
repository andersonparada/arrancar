import { sql } from 'drizzle-orm';
import { check, index, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';

type Columnas = Record<
  | 'empresaId'
  | 'trabajadorId'
  | 'relacionId'
  | 'localidadId'
  | 'fechaDeAviso'
  | 'fechaDeCertificacion'
  | 'fechaRealDeParto'
  | 'fechaFinDeLactancia'
  | 'fechaFinDeProteccion'
  | 'juzgado'
  | 'expediente'
  | 'fechaDeAutorizacion'
  | 'anuladaEn',
  AnyPgColumn
>;

/** La autorización judicial va completa o no va: juzgado, expediente y fecha, de 1 a 120 caracteres los dos textos. */
function autorizacionCompleta(t: Columnas) {
  return check(
    'protecciones_de_maternidad_autorizacion_valida',
    sql`(${t.juzgado} is null) = (${t.expediente} is null)
      and (${t.juzgado} is null) = (${t.fechaDeAutorizacion} is null)
      and (${t.juzgado} is null or char_length(${t.juzgado}) between 1 and 120)
      and (${t.expediente} is null or char_length(${t.expediente}) between 1 and 120)`,
  );
}

/** El orden de las fechas; el dominio y Zod lo repiten con mensajes claros y este check queda solo de respaldo. */
function ordenDeLasFechas(t: Columnas) {
  return [
    check(
      'protecciones_de_maternidad_certificacion_valida',
      sql`${t.fechaDeCertificacion} is null or ${t.fechaDeCertificacion} >= ${t.fechaDeAviso}`,
    ),
    check(
      'protecciones_de_maternidad_lactancia_valida',
      sql`${t.fechaFinDeLactancia} is null or (${t.fechaRealDeParto} is not null and ${t.fechaFinDeLactancia} > ${t.fechaRealDeParto})`,
    ),
    check(
      'protecciones_de_maternidad_cierre_valido',
      sql`${t.fechaFinDeProteccion} is null or ${t.fechaFinDeProteccion} >= ${t.fechaDeAviso}`,
    ),
  ];
}

/** Un solo aviso por fecha en una relación (no se duplica con un doble clic) y los índices de las llaves. */
export function reglasDeProteccionDeMaternidad(t: Columnas) {
  return [
    uniqueIndex('protecciones_de_maternidad_aviso_unico')
      .on(t.empresaId, t.relacionId, t.fechaDeAviso)
      .where(sql`${t.anuladaEn} is null`),
    index('protecciones_de_maternidad_trabajador_idx').on(t.trabajadorId),
    index('protecciones_de_maternidad_relacion_idx').on(t.relacionId),
    index('protecciones_de_maternidad_localidad_idx').on(t.localidadId),
    autorizacionCompleta(t),
    ...ordenDeLasFechas(t),
  ];
}
