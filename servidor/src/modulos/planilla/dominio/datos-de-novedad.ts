/** El trabajo en el día de descanso o en un asueto: las horas se pagan con recargo, además del día ya pagado (PL-ASU). */
export const CLASE_EN_DESCANSO = 'horas_en_descanso_o_asueto';
/** Las que se pueden escribir en «Novedades» y en su Excel. */
export const CLASES_QUE_SE_ESCRIBEN = ['ausencia', 'dias', 'horas', 'unidades', 'monto', CLASE_EN_DESCANSO] as const;
/** `horas_ordinarias` solo nace de El día de la cuadrilla: cuenta como día, a diferencia de las `horas` (extra o nocturnas). */
export const CLASES_DE_NOVEDAD = [...CLASES_QUE_SE_ESCRIBEN, 'horas_ordinarias'] as const;
export const MOTIVOS_DE_AUSENCIA = [
  'injustificada',
  'permiso_sin_goce',
  'suspension_igss',
  'suspension_sin_cobertura_igss',
  'permiso_con_goce',
] as const;
/** `descuentos`: lo que genera Planilla misma al condonar una deuda o reintegrar un descuento (PL-8d, §37.5); `cuadrilla`: el
 * reparto de una jornada (§39.11); `dia_de_cuadrilla`: lo anotado en El día de la cuadrilla (PL-DIA). */
export const ORIGENES_DE_NOVEDAD = [
  'manual',
  'cultivos',
  'ganaderia',
  'descuentos',
  'cuadrilla',
  'dia_de_cuadrilla',
] as const;
export const ESTADOS_DE_NOVEDAD = ['vigente', 'anulada'] as const;

export type ClaseDeNovedad = (typeof CLASES_DE_NOVEDAD)[number];
export type MotivoDeAusencia = (typeof MOTIVOS_DE_AUSENCIA)[number];
export type OrigenDeNovedad = (typeof ORIGENES_DE_NOVEDAD)[number];
export type EstadoDeNovedad = (typeof ESTADOS_DE_NOVEDAD)[number];

/** La forma de cálculo que debe tener el concepto de cada clase de novedad (`ausencia` no lleva concepto). */
export const FORMA_DE_CALCULO_POR_CLASE = {
  dias: 'por_dia',
  horas: 'por_hora',
  horas_ordinarias: 'por_hora',
  unidades: 'por_unidad',
  monto: 'monto_fijo',
  horas_en_descanso_o_asueto: 'sistema',
} as const;

/**
 * Lo que se escribe de una novedad (`docs/modulos/diseno-planilla.md` §3.8): días no trabajados con su motivo, días
 * laborados, horas, unidades de destajo o un monto único. Se pide una cantidad o un monto según la clase.
 */
export interface DatosDeNovedad {
  trabajadorId: string;
  fecha: string;
  clase: ClaseDeNovedad;
  motivoDeAusencia: MotivoDeAusencia | null;
  conceptoId: string | null;
  /** Días, horas o unidades; el monto de la clase `monto` viaja aparte, en texto. */
  cantidad: string | null;
  monto: string | null;
  observaciones: string | null;
  /**
   * Primer día del período de aguinaldo (1 de diciembre) o de Bono 14 (1 de julio) que paga una novedad de monto con un
   * concepto de esa naturaleza: el finiquito descuenta lo ya pagado de cada período (§23.4.3).
   */
  periodoDePrestacion?: string | null;
}
