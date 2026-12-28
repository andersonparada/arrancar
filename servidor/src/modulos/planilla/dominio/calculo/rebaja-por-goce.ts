/**
 * Qué baja con un goce (`bajaConElGoce`) y cómo baja cada forma en que una condición lo paga (`rebajaPorGoce`). Es la
 * única copia de las dos reglas: la usan el motor, el registro del goce (también sobre lo que una ordinaria ya pagó) y el
 * cálculo de las planillas; la base solo devuelve la naturaleza y la forma.
 */
import type { FormaDeCalculo } from '../datos-de-concepto.js';
import type { Naturaleza } from '../naturalezas.js';
import type { Periodo } from '../periodos-de-planilla.js';
import type { ConceptoAsignado, ConceptoDeCalculo } from './entrada.js';

type ConceptoQuePaga = Pick<ConceptoDeCalculo, 'naturaleza' | 'formaDeCalculo'>;

/** Lo que distingue una forma de otra. */
export interface FormaDeSalario {
  formaDeCalculo: FormaDeCalculo;
  proporcional: boolean;
  /** La condición trae una cantidad fija de días, horas o unidades. */
  conCantidad: boolean;
}

/**
 * `con_sus_dias`: se calcula con los días pagados o con lo anotado, y los del goce no están. `por_el_periodo`: paga el
 * período entero y se le quita la parte de los días de goce. `por_dias_del_mes`: un monto por mes repartido entre sus días.
 * `sin_regla`: no hay una rebaja sencilla y exacta, así que ese goce no se paga aparte.
 */
export type RebajaPorGoce = 'con_sus_dias' | 'por_el_periodo' | 'por_dias_del_mes' | 'sin_regla';

export type MotivoSinRebaja = 'cantidad_fija' | 'porcentaje_o_formula' | 'mes_partido';

const porCantidad = ({ conCantidad }: FormaDeSalario): RebajaPorGoce => (conCantidad ? 'sin_regla' : 'con_sus_dias');

/** Una forma de cálculo nueva no compila hasta que se diga aquí cómo baja. */
const REBAJAS: Record<FormaDeCalculo, (forma: FormaDeSalario) => RebajaPorGoce> = {
  monto_fijo: ({ proporcional }) => (proporcional ? 'con_sus_dias' : 'por_el_periodo'),
  monto_mensual: () => 'por_dias_del_mes',
  por_dia: porCantidad,
  por_hora: porCantidad,
  por_unidad: porCantidad,
  porcentaje: () => 'sin_regla',
  formula: () => 'sin_regla',
  // Lo del motor (séptimo, asuetos, complementos) sale de los días y no se asigna a una condición.
  sistema: () => 'con_sus_dias',
};

export const rebajaPorGoce = (forma: FormaDeSalario): RebajaPorGoce => REBAJAS[forma.formaDeCalculo](forma);

/** ¿Lo que pagó una planilla de esta forma incluye también los días de un goce registrado después? */
export const pagaSinMirarLosDias = (forma: FormaDeSalario): boolean => rebajaPorGoce(forma) !== 'con_sus_dias';

/**
 * Por qué el período con días de goce no se puede rebajar, o `null` si sí. Un monto por mes no se rebaja en un período que
 * empieza en un mes y termina en otro: cada semana cuenta entera en el mes en que termina.
 */
export function motivoSinRebaja(forma: FormaDeSalario, periodo: Periodo): MotivoSinRebaja | null {
  const rebaja = rebajaPorGoce(forma);
  if (rebaja === 'sin_regla') return forma.conCantidad ? 'cantidad_fija' : 'porcentaje_o_formula';
  const partido = periodo.desde.slice(0, 7) !== periodo.hasta.slice(0, 7);
  return rebaja === 'por_dias_del_mes' && partido ? 'mes_partido' : null;
}

/**
 * ¿Lo que paga este concepto de la condición baja con los días de goce? El salario ordinario y la bonificación voluntaria
 * pactada, que ya van en el promedio con que se pagan las vacaciones (CT art. 134). La bonificación en porcentaje no se
 * clasifica: sigue a su base.
 */
export const bajaConElGoce = ({ naturaleza, formaDeCalculo }: ConceptoQuePaga): boolean =>
  naturaleza === 'salario_ordinario' || (naturaleza === 'bonificacion_voluntaria' && formaDeCalculo !== 'porcentaje');

/**
 * De lo que una planilla ya pagó, lo que baja con un goce. Cada texto es «naturaleza:forma:proporcional» de una línea de la
 * condición. Una línea por día, hora o unidad se toma como de cantidad fija: la del sueldo por sus días ya la detiene
 * `goce_en_sueldo_pagado`.
 */
export function salariosPagadosQueBajan(lineas: readonly string[]): FormaDeSalario[] {
  return lineas.flatMap((texto) => {
    const [naturaleza, formaDeCalculo, proporcional] = texto.split(':') as [Naturaleza, FormaDeCalculo, string];
    const forma = { formaDeCalculo, proporcional: proporcional === 'true', conCantidad: true };
    return bajaConElGoce({ naturaleza, formaDeCalculo }) ? [forma] : [];
  });
}

export const formaDeSalario = ({ concepto, cantidad }: ConceptoAsignado): FormaDeSalario => ({
  formaDeCalculo: concepto.formaDeCalculo,
  proporcional: concepto.proporcional,
  conCantidad: cantidad !== null,
});
