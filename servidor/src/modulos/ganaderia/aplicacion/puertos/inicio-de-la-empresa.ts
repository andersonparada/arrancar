import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** Desde cuándo lleva la empresa sus registros en el sistema; `null` si aún no la tiene. */
export interface InicioDeLaEmpresaDeGanaderia {
  fecha(operador: Operador): Promise<string | null>;
}
