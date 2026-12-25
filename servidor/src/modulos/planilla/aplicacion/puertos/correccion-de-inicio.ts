import type { ReciboEnPlanilla, RegistrosAnteriores } from '../../dominio/correccion-de-inicio.js';

export interface PlanillasDeLaRelacion {
  reciboEn: ReciboEnPlanilla | null;
  /** ¿Alguna planilla aprobada o pagada del grupo cubre días entre la fecha nueva y la actual? */
  cubrePeriodoAprobado: boolean;
}

/** Lo que de la base necesita corregir la fecha de ingreso de una relación. */
export interface CorreccionDeInicio {
  /** Bloquea las planillas sin aprobar del grupo y dice en qué estado están los recibos de la relación. */
  preparar(relacionId: string, nueva: string): Promise<PlanillasDeLaRelacion>;
  /** Lo registrado de la persona desde que empezó la relación hasta antes de `fecha`, sin límite de alcance. */
  registrosAntesDe(relacionId: string, fecha: string): Promise<RegistrosAnteriores>;
  fechaDeCorteDelSaldo(relacionId: string): Promise<string | null>;
  /** De esos meses (`AAAA-MM-01`), los que ya tienen declaración del IGSS presentada o pagada. */
  mesesDeclarados(meses: readonly string[]): Promise<string[]>;
  /** Cambia desde cuándo rige la primera condición de la relación; no toca nada más. */
  moverCondicion(condicionId: string, vigenteDesde: string): Promise<void>;
}
