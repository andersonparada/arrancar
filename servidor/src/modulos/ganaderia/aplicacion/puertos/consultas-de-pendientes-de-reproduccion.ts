import type { HembraConEventos } from '../dto/pendientes-de-reproduccion.dto.js';

/** Lectura masiva (sin una consulta por hembra) de lo reproductivo de las hembras en el hato. */
export interface ConsultasDePendientesDeReproduccion {
  /** Las hembras que siguen en el hato y que el operador ve, con sus servicios, diagnósticos, partos y lactancias. */
  hembrasEnElHato(): Promise<HembraConEventos[]>;
}
