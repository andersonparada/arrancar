import type { DestinoDelCosto, Periodicidad } from '../datos-de-puesto.js';
import type { ActividadDeSalarioMinimo } from '../salario-minimo.js';

/** Cómo se mide la base mínima de quien cobra por semana o catorcena (`planilla.igss.base_minima_por_periodo`). */
export const BASES_MINIMAS = ['por_dias', 'mes_completo'] as const;
export type BaseMinimaPorPeriodo = (typeof BASES_MINIMAS)[number];

/** Por qué conviene revisar a una persona antes de presentar; las dos primeras además la dejan sin estimado. */
export type MotivoDeRevision =
  'sin_pago_en_el_mes' | 'sin_circunscripcion' | 'varias_condiciones' | 'suspension_en_el_mes';

/** Una relación laboral por sus fechas; sin `hasta`, sigue vigente. */
export interface TramoDeRelacion {
  desde: string;
  hasta: string | null;
}

/** Una persona afiliada en un mes, con lo que sus planillas aprobadas le pagaron y dónde trabaja. */
export interface PersonaDelMes {
  trabajadorId: string;
  nombre: string;
  /** El salario afecto de todos sus recibos del mes. */
  salarioCentavos: number;
  /** La cuota laboral y la patronal calculadas sobre ese salario. */
  cuotasCentavos: number;
  conPagos: boolean;
  destino: DestinoDelCosto;
  localidadId: string | null;
  actividad: ActividadDeSalarioMinimo;
  departamentoCodigo: string | null;
  grupoId: string;
  periodicidad: Periodicidad;
  fechaAncla: string;
  relaciones: TramoDeRelacion[];
  /** Cambió de actividad, de departamento o de grupo de pago dentro del mes. */
  variasCondiciones: boolean;
  conSuspension: boolean;
}

/** El período de una planilla ordinaria aprobada. */
export interface PeriodoAprobado {
  grupoId: string;
  desde: string;
  hasta: string;
}

/** Lo que las planillas de un mes dicen para estimar la cuota mínima. */
export interface DatosDelMesParaLaCuotaMinima {
  personas: PersonaDelMes[];
  periodos: PeriodoAprobado[];
}

/** El estimado de una persona, que queda congelado al preparar la declaración. */
export interface AjusteDePersona {
  trabajadorId: string;
  nombre: string;
  destino: DestinoDelCosto;
  localidadId: string | null;
  actividad: ActividadDeSalarioMinimo;
  circunscripcion: number | null;
  salarioCentavos: number;
  cuotasCentavos: number;
  /** La base mínima con que se estimó. */
  baseCentavos: number;
  /** La base si el IGSS pidiera el mes completo. */
  baseMesCompletoCentavos: number;
  diasDeRelacion: number;
  diasDelPeriodo: number;
  /** Falso si no se pudo estimar: se lista para preguntar. */
  calculado: boolean;
  ajusteCentavos: number;
  ajusteMaximoCentavos: number;
  revisar: MotivoDeRevision[];
}
