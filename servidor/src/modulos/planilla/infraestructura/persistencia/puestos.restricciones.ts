import { sql } from 'drizzle-orm';
import { check, foreignKey, index, unique, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { departamentos } from '../../../empresas/infraestructura/persistencia/departamentos.tablas.js';
import {
  CLASES_DE_TRABAJO,
  DESTINOS_DEL_COSTO,
  JORNADAS,
  PERIODICIDADES,
  NATURALEZAS_DE_LA_LABOR,
  TIPOS_DE_PAGO,
  UNIDADES_DEL_SALARIO,
} from '../../dominio/datos-de-puesto.js';
import { ACTIVIDADES_DE_SALARIO_MINIMO } from '../../dominio/salario-minimo.js';

type Columnas = Record<
  | 'id'
  | 'empresaId'
  | 'nombre'
  | 'descripcion'
  | 'departamentoId'
  | 'actividad'
  | 'tipoDePago'
  | 'periodicidad'
  | 'salarioBase'
  | 'unidadDelSalario'
  | 'jornada'
  | 'horasSemanales'
  | 'destinoDelCosto'
  | 'claseDeTrabajo'
  | 'naturalezaDeLaLabor'
  | 'activo',
  AnyPgColumn
>;

const lista = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

/** Únicos (el nombre en la empresa), el destino de la llave de `condiciones` y los índices. */
export function unicosDePuesto(t: Columnas) {
  return [
    uniqueIndex('puestos_nombre_unico').on(t.empresaId, nombreNormalizado(t.nombre)),
    unique('puestos_id_empresa_unico').on(t.id, t.empresaId),
    index('puestos_activo_idx').on(t.empresaId, t.activo),
    index('puestos_departamento_idx').on(t.departamentoId),
    foreignKey({
      name: 'puestos_departamento_fk',
      columns: [t.departamentoId, t.empresaId],
      foreignColumns: [departamentos.id, departamentos.empresaId],
    }),
  ];
}

/** Las reglas de forma; el dominio y Zod las repiten para dar mensajes claros. */
export function reglasDePuesto(t: Columnas) {
  return [
    check('puestos_nombre_valido', sql`char_length(trim(${t.nombre})) between 1 and 80`),
    check(
      'puestos_descripcion_valida',
      sql`${t.descripcion} is null or char_length(${t.descripcion}) between 1 and 300`,
    ),
    check('puestos_actividad_valida', sql`${t.actividad} in (${lista(ACTIVIDADES_DE_SALARIO_MINIMO)})`),
    check('puestos_tipo_de_pago_valido', sql`${t.tipoDePago} in (${lista(TIPOS_DE_PAGO)})`),
    check('puestos_periodicidad_valida', sql`${t.periodicidad} in (${lista(PERIODICIDADES)})`),
    check('puestos_jornada_valida', sql`${t.jornada} in (${lista(JORNADAS)})`),
    check('puestos_destino_valido', sql`${t.destinoDelCosto} in (${lista(DESTINOS_DEL_COSTO)})`),
    check('puestos_clase_valida', sql`${t.claseDeTrabajo} in (${lista(CLASES_DE_TRABAJO)})`),
    check('puestos_naturaleza_valida', sql`${t.naturalezaDeLaLabor} in (${lista(NATURALEZAS_DE_LA_LABOR)})`),
    ...reglasDelSalario(t),
    check(
      'puestos_horas_de_la_jornada_parcial',
      sql`(${t.jornada} = 'parcial') = (${t.horasSemanales} is not null) and (${t.horasSemanales} is null or (${t.horasSemanales} > 0 and ${t.horasSemanales} < 48))`,
    ),
  ];
}

function reglasDelSalario(t: Columnas) {
  return [
    check('puestos_salario_positivo', sql`${t.salarioBase} is null or ${t.salarioBase} > 0`),
    check('puestos_salario_con_unidad', sql`(${t.salarioBase} is null) = (${t.unidadDelSalario} is null)`),
    check(
      'puestos_unidad_valida',
      sql`${t.unidadDelSalario} is null or ${t.unidadDelSalario} in (${lista(UNIDADES_DEL_SALARIO)})`,
    ),
    check(
      'puestos_unidad_por_tipo_de_pago',
      sql`${t.unidadDelSalario} is null or (${t.tipoDePago} = 'mixto') or (${t.tipoDePago} = 'sueldo' and ${t.unidadDelSalario} in ('mes', 'quincena', 'semana')) or (${t.tipoDePago} = 'jornal' and ${t.unidadDelSalario} in ('dia', 'hora'))`,
    ),
    check(
      'puestos_destajo_sin_salario',
      sql`${t.tipoDePago} not in ('destajo', 'comision') or ${t.salarioBase} is null`,
    ),
  ];
}
