import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

export interface InicioDeLaContabilidad {
  fecha: string;
  /** Cuándo se armaron las aperturas; `null` mientras estén por armar. */
  aperturaArmadaEn: Date | null;
}

/** La contabilidad de la empresa activa, o `null` sin Contabilidad activa o sin inicio. */
export interface FechaDeInicioContable {
  obtener(operador: Operador): Promise<InicioDeLaContabilidad | null>;
}
