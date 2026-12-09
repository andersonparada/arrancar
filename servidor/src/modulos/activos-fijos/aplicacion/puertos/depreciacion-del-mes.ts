import type { IncisoFiscal } from '../../dominio/incisos-fiscales.js';

/** La depreciación contable de un activo en un mes ya cerrado, o el activo sin cuota si ese mes todavía no se cierra. */
export interface DepreciacionDelMesDeActivo {
  activoId: string;
  incisoFiscal: IncisoFiscal;
  localidadId: string | null;
  /** Lo que depreció en el libro contable (0 si el activo no tuvo cuota vigente en el mes). */
  montoCentavos: number;
}

/** Lo que se pregunta: el mes (`aaaa-mm-01`), y opcionalmente los activos y la localidad. */
export interface FiltroDeDepreciacionDelMes {
  periodo: string;
  activoIds?: readonly string[];
  localidadId?: string;
}

/** Lee la depreciación contable del mes que dejaron las cuotas vigentes. La seguridad por empresa (RLS) limita lo que se ve. */
export interface LectorDeDepreciacionDelMes {
  /**
   * Con `activoIds`, un renglón por cada activo que existe (con 0 si no tuvo cuota); sin ellos, uno por cada activo con
   * cuota vigente en el mes. `localidadId` deja solo los de esa localidad (la del centro de costo de la cuota).
   */
  delMes(filtro: FiltroDeDepreciacionDelMes): Promise<DepreciacionDelMesDeActivo[]>;
}
