/**
 * La naturaleza contable de cada aviso de la contingencia laboral (`docs/modulos/diseno-planilla.md` §34), según la sección 21
 * de la NIIF para las PYMES: una `obligacion` ya nació y se provisiona; una `posible` solo se revela en las notas. Es la
 * clasificación **sugerida**: el contador de cada empresa la confirma o la cambia (`planilla.contingencia.naturaleza_de_avisos`).
 */
export const NATURALEZAS_DE_CONTINGENCIA = ['obligacion', 'posible'] as const;

export type NaturalezaDeContingencia = (typeof NATURALEZAS_DE_CONTINGENCIA)[number];

/** Cada aviso que el reporte puede mostrar, con su naturaleza sugerida. */
export const NATURALEZA_SUGERIDA = {
  empresa_no_inscrita: 'obligacion',
  trabajador_sin_igss: 'obligacion',
  provision_de_cuotas_omitidas: 'obligacion',
  salario_bajo_el_minimo: 'obligacion',
  complemento_no_pagado: 'obligacion',
  jornal_no_completado: 'obligacion',
  relacion_terminada_sin_finiquito: 'obligacion',
  finiquito_sin_pagar: 'obligacion',
  jornadas_sin_repartir: 'obligacion',
  trabajo_por_revisar: 'obligacion',
  trabajo_pagado_bajo_lo_de_ley: 'obligacion',
  indemnizacion_fuera_del_sistema: 'obligacion',
  terminacion_antes_del_plazo: 'obligacion',
  prestacion_post_mortem_fuera_del_sistema: 'obligacion',
  salario_retirado_sin_entregar: 'obligacion',
  reintegro_sin_pagar: 'obligacion',
  comision_sin_descanso: 'obligacion',
  comision_sin_asueto: 'posible',
  condonacion_sin_tomar: 'posible',
  dias_pagados_sin_dpi: 'posible',
  altas_sin_documento: 'posible',
  posible_intermediario: 'posible',
  bonificacion_de_productividad_documentada: 'posible',
  posible_contrato_indefinido: 'posible',
  antiguedad_por_revisar: 'posible',
  contrato_verbal_no_permitido: 'posible',
  terminacion_con_posible_inamovilidad: 'posible',
  saldo_de_deuda_sin_cubrir: 'posible',
  prestaciones_excluidas: 'posible',
  periodo_anterior_sin_historial: 'posible',
  relacion_vencida: 'posible',
  relacion_sin_actividad: 'posible',
} as const satisfies Record<string, NaturalezaDeContingencia>;

export type AvisoDeContingencia = keyof typeof NATURALEZA_SUGERIDA;

/** Los avisos que el reporte conoce, para validar la configuración. */
export const AVISOS_DE_CONTINGENCIA = Object.keys(NATURALEZA_SUGERIDA) as AvisoDeContingencia[];

/** Lo que la empresa cambió respecto de la sugerencia: aviso → naturaleza. */
export type AjustesDeNaturaleza = Partial<Record<AvisoDeContingencia, NaturalezaDeContingencia>>;

const esAviso = (codigo: string): codigo is AvisoDeContingencia => codigo in NATURALEZA_SUGERIDA;

/** La naturaleza de un aviso: la que fijó la empresa o, si no, la sugerida (`posible` si el aviso no está en el catálogo). */
export function naturalezaDeUnAviso(codigo: string, ajustes: AjustesDeNaturaleza): NaturalezaDeContingencia {
  if (!esAviso(codigo)) return 'posible';
  return ajustes[codigo] ?? NATURALEZA_SUGERIDA[codigo];
}

/** Una fila con varios códigos es una obligación si alguno de ellos lo es. */
export function naturalezaDeLosAvisos(
  codigos: readonly string[],
  ajustes: AjustesDeNaturaleza,
): NaturalezaDeContingencia {
  return codigos.some((codigo) => naturalezaDeUnAviso(codigo, ajustes) === 'obligacion') ? 'obligacion' : 'posible';
}
