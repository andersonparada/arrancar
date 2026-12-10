import type { FiltroDeJornadas, JornadaDto } from '../dto/jornada.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasJornadas {
  listar(filtro: FiltroDeJornadas): Promise<JornadaDto[]>;
  /** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
  obtener(jornadaId: string): Promise<JornadaDto>;
}
