import type { EstadoDelRespaldo } from '../../dominio/estado-del-respaldo.js';

/**
 * `vigilado: false` cuando esta instalación no tiene respaldo que mirar (desarrollo, demo). Con `estado: null` hay algo
 * escrito que no se entiende.
 */
export type LecturaDelRespaldo = { vigilado: false } | { vigilado: true; estado: EstadoDelRespaldo | null };

export interface LectorDelEstadoDelRespaldo {
  /** Nunca falla: un estado que no existe o no se puede leer también es una respuesta. */
  leer(): Promise<LecturaDelRespaldo>;
}
