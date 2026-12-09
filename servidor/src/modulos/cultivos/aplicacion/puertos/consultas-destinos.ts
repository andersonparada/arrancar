import type { DestinoDto } from '../dto/destino.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasDestinos {
  listar(): Promise<DestinoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(destinoId: string): Promise<DestinoDto>;
}
