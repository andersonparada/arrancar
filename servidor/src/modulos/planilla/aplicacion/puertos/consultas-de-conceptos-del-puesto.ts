import type { InformacionDeConcepto } from '../../dominio/conceptos-de-puesto.js';

/** Lo que el puesto lee del catálogo de conceptos de la empresa. */
export interface ConsultasDeConceptosDelPuesto {
  /** Los conceptos que existan con esos ids (los que falten no vienen). */
  porIds(ids: readonly string[]): Promise<InformacionDeConcepto[]>;
  /** Los conceptos de ley con esas claves de sistema. */
  porClaves(claves: readonly string[]): Promise<InformacionDeConcepto[]>;
}
