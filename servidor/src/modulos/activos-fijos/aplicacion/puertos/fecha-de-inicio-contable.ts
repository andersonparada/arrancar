import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** Desde cuándo lleva la contabilidad la empresa activa, o `null` sin Contabilidad activa o sin inicio. */
export interface FechaDeInicioContable {
  obtener(operador: Operador): Promise<string | null>;
}
