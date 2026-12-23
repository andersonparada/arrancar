import { sql } from 'drizzle-orm';
import { check, index, type AnyPgColumn } from 'drizzle-orm/pg-core';

type Columnas = Record<
  | 'clase'
  | 'subtipoDeDeuda'
  | 'constanciaTipo'
  | 'constanciaNumero'
  | 'constanciaFecha'
  | 'constanciaArchivoId'
  | 'periodosMinimosDelPlan',
  AnyPgColumn
>;

/** La constancia que pide cada subtipo de deuda con el patrono. */
const constanciaDeLaDeuda = (t: Columnas) => sql`(${t.clase} = 'deuda_con_el_patrono' and (
            (${t.subtipoDeDeuda} = 'prestamo' and ${t.constanciaTipo} = 'documento_firmado')
            or (${t.subtipoDeDeuda} = 'tienda_o_comisariato' and ${t.constanciaTipo} = 'documento_de_venta' and ${t.constanciaNumero} is not null)
            or (${t.subtipoDeDeuda} = 'danos' and (${t.constanciaTipo} = 'aceptacion_escrita'
              or (${t.constanciaTipo} = 'sentencia' and ${t.constanciaNumero} is not null)))))`;

/** El subtipo y la constancia que pide cada clase (CT arts. 61, 62 y 99; `docs/modulos/diseno-planilla.md` §37.3). */
function reglasDeLaConstancia(t: Columnas) {
  return [
    check(
      'descuentos_deuda_con_subtipo',
      sql`(${t.clase} = 'deuda_con_el_patrono') = (${t.subtipoDeDeuda} is not null)`,
    ),
    check(
      'descuentos_subtipo_valido',
      sql`${t.subtipoDeDeuda} is null or ${t.subtipoDeDeuda} in ('prestamo', 'tienda_o_comisariato', 'danos')`,
    ),
    check(
      'descuentos_constancia_segun_la_clase',
      sql`coalesce(
        ${constanciaDeLaDeuda(t)}
        or (${t.clase} = 'anticipo' and (${t.constanciaTipo} is null or ${t.constanciaTipo} = 'documento_firmado'))
        or (${t.clase} = 'cuota_sindical' and ${t.constanciaTipo} in ('solicitud_del_sindicato', 'autorizacion_del_trabajador'))
        or (${t.clase} in ('prestamo_de_tercero', 'otro_voluntario') and ${t.constanciaTipo} = 'autorizacion_del_trabajador')
        or (${t.clase} in ('embargo_alimentos', 'embargo_comun') and ${t.constanciaTipo} is null),
        false)`,
    ),
  ];
}

/** La constancia viene completa («número o fecha»; el archivo solo con constancia) y el plan del anticipo y de los daños. */
function reglasDelDocumentoYDelPlan(t: Columnas) {
  return [
    check(
      'descuentos_constancia_completa',
      sql`(${t.constanciaTipo} is null and ${t.constanciaNumero} is null and ${t.constanciaFecha} is null and ${t.constanciaArchivoId} is null)
        or (${t.constanciaTipo} is not null and (${t.constanciaNumero} is not null or ${t.constanciaFecha} is not null))`,
    ),
    check(
      'descuentos_constancia_numero_largo',
      sql`${t.constanciaNumero} is null or char_length(trim(${t.constanciaNumero})) between 1 and 60`,
    ),
    check(
      'descuentos_periodos_del_plan',
      sql`(${t.clase} = 'anticipo' or ${t.subtipoDeDeuda} is not distinct from 'danos') = (${t.periodosMinimosDelPlan} is not null)
        and (${t.periodosMinimosDelPlan} is null or ${t.periodosMinimosDelPlan} >= 5)`,
    ),
  ];
}

/**
 * Los checks y el índice de lo que suma PL-8d a un descuento programado: subtipo, constancia y períodos del plan. Van en
 * un archivo propio para que unir con PL-8f (que toca otras columnas de la misma tabla) sea sencillo (§37.2).
 */
export const reglasDeConstanciaYPlan = (t: Columnas) => [
  ...reglasDeLaConstancia(t),
  ...reglasDelDocumentoYDelPlan(t),
  index('descuentos_constancia_archivo_idx')
    .on(t.constanciaArchivoId)
    .where(sql`${t.constanciaArchivoId} is not null`),
];
