import type { PlanillaQueEstorba } from '../../dominio/vacaciones/pasos-para-anular.js';

export interface PlanillasDelGoce {
  /** La planilla con ese id, si está calculada, aprobada o pagada y el usuario la ve. */
  porId(planillaId: string): Promise<PlanillaQueEstorba | null>;
  /**
   * La más reciente con ese número, en alguno de esos estados, cuyo período llega hasta `desde` o más: el número se
   * repite cada año. `null` si el usuario no la ve.
   */
  porNumero(numero: number, desde: string, estados: PlanillaQueEstorba['estado'][]): Promise<PlanillaQueEstorba | null>;
}
