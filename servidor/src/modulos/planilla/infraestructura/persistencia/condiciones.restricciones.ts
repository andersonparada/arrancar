import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';
import {
  CLASES_DE_TRABAJO,
  DESTINOS_DEL_COSTO,
  JORNADAS,
  TIPOS_DE_PAGO,
  UNIDADES_DEL_SALARIO,
} from '../../dominio/datos-de-puesto.js';
import { ACTIVIDADES_DE_SALARIO_MINIMO } from '../../dominio/salario-minimo.js';

type Columnas = Record<
  | 'vigenteDesde'
  | 'vigenteHasta'
  | 'nombreDelPuesto'
  | 'actividad'
  | 'jornada'
  | 'horasSemanales'
  | 'tipoDePago'
  | 'claseDeTrabajo'
  | 'salarioBase'
  | 'unidadDelSalario'
  | 'destinoDelCosto',
  AnyPgColumn
>;

const lista = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

/** Las reglas de forma de una condición; el dominio y Zod las repiten para dar mensajes claros. */
export function reglasDeCondicion(t: Columnas) {
  return [
    check('condiciones_vigencia_valida', sql`${t.vigenteHasta} is null or ${t.vigenteHasta} >= ${t.vigenteDesde}`),
    check('condiciones_puesto_nombre_valido', sql`char_length(trim(${t.nombreDelPuesto})) between 1 and 80`),
    check('condiciones_actividad_valida', sql`${t.actividad} in (${lista(ACTIVIDADES_DE_SALARIO_MINIMO)})`),
    check('condiciones_jornada_valida', sql`${t.jornada} in (${lista(JORNADAS)})`),
    check('condiciones_tipo_de_pago_valido', sql`${t.tipoDePago} in (${lista(TIPOS_DE_PAGO)})`),
    check('condiciones_clase_valida', sql`${t.claseDeTrabajo} in (${lista(CLASES_DE_TRABAJO)})`),
    check('condiciones_destino_valido', sql`${t.destinoDelCosto} in (${lista(DESTINOS_DEL_COSTO)})`),
    ...reglasDeSalario(t),
  ];
}

/** Horas de la jornada parcial, salario, unidad y tipo de pago. */
function reglasDeSalario(t: Columnas) {
  return [
    check(
      'condiciones_horas_de_la_jornada_parcial',
      sql`(${t.jornada} = 'parcial') = (${t.horasSemanales} is not null) and (${t.horasSemanales} is null or (${t.horasSemanales} > 0 and ${t.horasSemanales} < 48))`,
    ),
    check('condiciones_salario_no_negativo', sql`${t.salarioBase} is null or ${t.salarioBase} >= 0`),
    check('condiciones_salario_con_unidad', sql`(${t.salarioBase} is null) = (${t.unidadDelSalario} is null)`),
    check(
      'condiciones_unidad_valida',
      sql`${t.unidadDelSalario} is null or ${t.unidadDelSalario} in (${lista(UNIDADES_DEL_SALARIO)})`,
    ),
    check(
      'condiciones_unidad_por_tipo_de_pago',
      sql`${t.unidadDelSalario} is null or (${t.tipoDePago} = 'mixto') or (${t.tipoDePago} = 'sueldo' and ${t.unidadDelSalario} in ('mes', 'quincena', 'semana')) or (${t.tipoDePago} = 'jornal' and ${t.unidadDelSalario} in ('dia', 'hora'))`,
    ),
    ...reglasDeQuienNoLlevaSalario(t),
  ];
}

/** El destajo y «solo comisión» no llevan salario base; los demás, sí. */
function reglasDeQuienNoLlevaSalario(t: Columnas) {
  return [
    check(
      'condiciones_destajo_sin_salario',
      sql`${t.tipoDePago} not in ('destajo', 'comision') or ${t.salarioBase} is null`,
    ),
    check(
      'condiciones_salario_obligatorio',
      sql`${t.tipoDePago} in ('destajo', 'comision') or ${t.salarioBase} is not null`,
    ),
  ];
}
