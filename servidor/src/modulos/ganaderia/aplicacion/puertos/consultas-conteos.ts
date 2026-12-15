import type { ConteoDto, FiltroDeConteos, FichaDeConteoDto } from '../dto/conteo.dto.js';

/** Lecturas de conteos para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasConteos {
  /**
   * El conteo con sus líneas (y, cerrado, la foto del sistema y la diferencia de cada una).
   * @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve.
   */
  obtener(conteoId: string): Promise<FichaDeConteoDto>;
  /** Del más reciente al más antiguo. */
  listar(filtro: FiltroDeConteos): Promise<ConteoDto[]>;
}
