import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** Desde cuándo lleva la empresa su contabilidad en el sistema; `null` sin Contabilidad o sin inicio. */
export interface InicioContableDeGanaderia {
  fecha(operador: Operador): Promise<string | null>;
}
