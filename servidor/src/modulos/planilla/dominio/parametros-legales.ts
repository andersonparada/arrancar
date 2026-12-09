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
  'embargo_excedente_max_pct',
  'embargo_adicional_con_alimentos_pct',
  'provision_indemnizacion_fiscal_pct',
  'umbral_bancarizacion',
  'jornada_total_max_horas',
] as const;

export type ClaveDeParametro = (typeof CLAVES_DE_PARAMETROS)[number];

export function esClaveDeParametro(clave: string): clave is ClaveDeParametro {
  return (CLAVES_DE_PARAMETROS as readonly string[]).includes(clave);
}
