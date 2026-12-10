import type { CambioDeCierre } from '../../dominio/cierre.js';
import type { CambioDeCierreDto } from '../dto/cierre.dto.js';

/** Lo mínimo que necesita quien revisa el cierre: la fecha vigente. */
export interface FechaDeCierre {
  /** La fecha hasta la que Ganadería está cerrada (inclusive) o nulo si nunca se cerró. */
  fechaVigente(): Promise<string | null>;
}

/** El historial de cierres de la empresa: solo se agrega, la vigente es la última fila. */
export interface CierresDeGanaderia extends FechaDeCierre {
  historial(): Promise<CambioDeCierreDto[]>;
  agregar(cambio: CambioDeCierre): Promise<CambioDeCierreDto>;
}
