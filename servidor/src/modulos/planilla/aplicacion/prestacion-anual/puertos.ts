import { finDelPeriodoDeLaPrestacion } from '../../dominio/calculo/finiquito/fechas.js';
import type { EstadoDePlanilla, TipoDePlanilla } from '../../dominio/datos-de-planilla.js';
import type { PlanillaParaLeer } from '../puertos/puertos-de-calculo.js';
import type { RelacionPorLiquidar } from '../puertos/puertos-de-finiquito.js';

/**
 * Una relación vigente al cierre del período de una prestación. Tiene la forma de una relación por liquidar para leer su
 * historial con la misma cuenta del finiquito: `fechaDeFin` es el corte del cómputo y la de verdad va aparte.
 */
export interface RelacionDePrestacion extends RelacionPorLiquidar {
  fechaDeFinReal: string | null;
}

export interface LectorDeRelacionesDePrestacion {
  leer(planilla: PlanillaParaLeer): Promise<RelacionDePrestacion[]>;
  /** Los ids de todas las relaciones de la planilla, sin limitar por alcance de localidad y grupo. */
  idsDeTodas(planilla: PlanillaParaLeer): Promise<string[]>;
}

/** Lo que falta registrar de las personas en el período. */
export interface LectorDeDatosFaltantes {
  /** Quienes tienen parte del rango sin planilla ordinaria aprobada, en cualquier grupo en que estuvieron. */
  sinOrdinariaAprobada(trabajadorIds: readonly string[], rango: { desde: string; hasta: string }): Promise<Set<string>>;
  conPermisoSinGoce(trabajadorIds: readonly string[], rango: { desde: string; hasta: string }): Promise<Set<string>>;
}

/** El día hasta el que se cuenta: el cierre del período o, en un resumen antes de cerrarlo, hoy. */
export function cierreDe({ periodoDePrestacion, corte }: PlanillaParaLeer): string {
  const cierre = finDelPeriodoDeLaPrestacion(periodoDePrestacion!);
  return corte !== undefined && corte < cierre ? corte : cierre;
}

export interface GrupoDelResumen {
  id: string;
  nombre: string;
}

export interface PlanillaDeLaPrestacion {
  id: string;
  numero: number;
  anio: number;
  grupoDePagoId: string;
  estado: EstadoDePlanilla;
  fechaDePago: string;
}

/** Lo que el resumen de una prestación lee además de las personas. */
export interface ConsultasDePrestacionAnual {
  grupos(): Promise<GrupoDelResumen[]>;
  /** Las planillas de la prestación y el período que no están anuladas. */
  planillas(tipo: TipoDePlanilla, periodo: string): Promise<PlanillaDeLaPrestacion[]>;
  /** Quienes terminaron en el rango y no tienen finiquito aprobado: no entran en la planilla. */
  terminadasSinFiniquito(desde: string, hasta: string): Promise<{ trabajadorId: string; fechaDeFin: string }[]>;
}
