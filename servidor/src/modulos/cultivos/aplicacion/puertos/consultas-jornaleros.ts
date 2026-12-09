import type { JornaleroDto } from '../dto/jornalero.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasJornaleros {
  listar(): Promise<JornaleroDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(jornaleroId: string): Promise<JornaleroDto>;
}
