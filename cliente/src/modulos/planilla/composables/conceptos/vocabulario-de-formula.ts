/** Lo que una fórmula puede nombrar (`docs/modulos/diseno-planilla.md` §3.3), con su explicación para el editor. */
export interface ElementoDeFormula {
  /** Lo que se escribe en la fórmula. */
  texto: string;
  descripcion: string;
}

export const LIMITE_DE_FORMULA = 300;

export const VARIABLES_DE_FORMULA: ElementoDeFormula[] = [
  { texto: 'salario_base', descripcion: 'Salario base de la condición' },
  { texto: 'salario_mensual', descripcion: 'Salario llevado a un mes' },
  { texto: 'salario_diario', descripcion: 'Salario por día' },
  { texto: 'salario_hora', descripcion: 'Salario por hora' },
  { texto: 'dias_del_periodo', descripcion: 'Días del período de la planilla' },
  { texto: 'dias_pagados', descripcion: 'Días que se pagan en el período' },
  { texto: 'dias_laborados', descripcion: 'Días trabajados' },
  { texto: 'dias_de_ausencia', descripcion: 'Días de ausencia' },
  { texto: 'horas_extra', descripcion: 'Horas extra de la novedad' },
  { texto: 'unidades', descripcion: 'Unidades de la novedad (destajo)' },
  { texto: 'base_seguridad_social', descripcion: 'Base sobre la que se cotiza al IGSS' },
  { texto: 'base_ordinaria', descripcion: 'Base ordinaria' },
  { texto: 'devengado', descripcion: 'Lo devengado, sin reintegros de descuentos ni deudas condonadas' },
  { texto: 'antiguedad_en_dias', descripcion: 'Días de antigüedad' },
  { texto: 'afiliado_igss', descripcion: '1 si el trabajador está afiliado al IGSS, 0 si no' },
];

/** Las cifras de la ley que una fórmula puede leer, escritas como `param.<clave>`. */
export const PARAMETROS_DE_FORMULA: ElementoDeFormula[] = [
  { texto: 'param.igss_laboral_pct', descripcion: 'Cuota laboral del IGSS (%)' },
  { texto: 'param.igss_patronal_pct', descripcion: 'Cuota patronal del IGSS (%)' },
  { texto: 'param.irtra_pct', descripcion: 'IRTRA (%): la cifra de la ley, aunque la empresa no lo pague' },
  { texto: 'param.intecap_pct', descripcion: 'INTECAP (%): la cifra de la ley, aunque la empresa no lo pague' },
  { texto: 'param.bonificacion_incentivo_mensual', descripcion: 'Bonificación incentivo mensual' },
  { texto: 'param.recargo_hora_extra_pct', descripcion: 'Recargo de la hora extra (%)' },
  { texto: 'param.embargo_alimentos_max_pct', descripcion: 'Embargo por alimentos, máximo (%)' },
  { texto: 'param.embargo_comun_max_pct', descripcion: 'Embargo común, máximo (%)' },
  { texto: 'param.embargo_adicional_con_alimentos_pct', descripcion: 'Embargo adicional con alimentos (%)' },
  { texto: 'param.embargo_total_max_con_alimentos_pct', descripcion: 'Embargo total máximo con alimentos (%)' },
  { texto: 'param.provision_indemnizacion_fiscal_pct', descripcion: 'Provisión fiscal de indemnización (%)' },
  { texto: 'param.umbral_bancarizacion', descripcion: 'Umbral de bancarización' },
  { texto: 'param.jornada_total_max_horas', descripcion: 'Máximo de horas de la jornada' },
  { texto: 'param.aguinaldo_pct', descripcion: 'Aguinaldo (%)' },
  { texto: 'param.bono_14_pct', descripcion: 'Bono 14 (%)' },
  { texto: 'param.vacaciones_dias_por_anio', descripcion: 'Días de vacaciones por año' },
  { texto: 'param.vacaciones_meses_promedio_agricola', descripcion: 'Meses de promedio de vacaciones (agrícola)' },
  { texto: 'param.vacaciones_meses_promedio_general', descripcion: 'Meses de promedio de vacaciones (general)' },
  { texto: 'param.vacaciones_dias_minimos_trabajados', descripcion: 'Días mínimos trabajados para vacaciones' },
  { texto: 'param.contrato_verbal_dias_max', descripcion: 'Días máximos del contrato verbal' },
  { texto: 'param.contrato_verbal_obra_monto_max', descripcion: 'Monto máximo del contrato verbal de obra' },
];

/** Las funciones y su forma de escribirse; el fragmento deja el cursor listo para completar. */
export const FUNCIONES_DE_FORMULA: ElementoDeFormula[] = [
  { texto: 'min(a, b)', descripcion: 'El menor de dos valores' },
  { texto: 'max(a, b)', descripcion: 'El mayor de dos valores' },
  { texto: 'redondear(x, 2)', descripcion: 'Redondea x a los decimales que se indiquen' },
  { texto: 'si(a > b, entonces, sino)', descripcion: 'Elige un valor según la condición (> >= < <= =)' },
];

/** La ayuda breve que se muestra bajo el editor. */
export const AYUDA_DE_FORMULA =
  'Se puede sumar, restar, multiplicar y dividir; usar paréntesis, min, max, redondear y si. ' +
  'Los demás conceptos se nombran por su código. Hasta 300 caracteres. El resultado se da en quetzales.';
