/**
 * Las cifras de la ley que Planilla lee con vigencia (`docs/modulos/diseno-planilla.md` §5.1). Ninguna va escrita en
 * el código: soporte las siembra y las corrige. Lo que depende de la empresa (si paga INTECAP, el séptimo de 5 o 6 días)
 * es configuración, no parámetro.
 */
export const CLAVES_DE_PARAMETROS = [
  'igss_laboral_pct',
  'igss_patronal_pct',
  'irtra_pct',
  'intecap_pct',
  'bonificacion_incentivo_mensual',
  'recargo_hora_extra_pct',
  'embargo_alimentos_max_pct',
  'embargo_comun_max_pct',
  'embargo_adicional_con_alimentos_pct',
  'embargo_total_max_con_alimentos_pct',
  'provision_indemnizacion_fiscal_pct',
  'umbral_bancarizacion',
  'jornada_total_max_horas',
  // Las que lee el finiquito de PL-FT (diseno-planilla.md §23.4.8) y el aviso del contrato verbal (§23.7.5).
  'aguinaldo_pct',
  'bono_14_pct',
  'vacaciones_dias_por_anio',
  'vacaciones_meses_promedio_agricola',
  'vacaciones_meses_promedio_general',
  'vacaciones_dias_minimos_trabajados',
  'finiquito_periodos_anteriores_max',
  'contrato_verbal_dias_max',
  'contrato_verbal_obra_monto_max',
  // Los meses de lactancia que protegen a la persona (CT art. 153; PL-EL, diseno-planilla.md §34): la ley, no la empresa.
  'lactancia_meses',
  // Los días de descanso posnatal (CT art. 152): la lactancia se cuenta desde que la madre regresa a sus labores.
  'descanso_postnatal_dias',
] as const;

export type ClaveDeParametro = (typeof CLAVES_DE_PARAMETROS)[number];

export function esClaveDeParametro(clave: string): clave is ClaveDeParametro {
  return (CLAVES_DE_PARAMETROS as readonly string[]).includes(clave);
}
