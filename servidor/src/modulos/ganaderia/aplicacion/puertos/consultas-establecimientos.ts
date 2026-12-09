import type { EstablecimientoDto } from '../dto/establecimiento.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasEstablecimientos {
  listar(): Promise<EstablecimientoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(establecimientoId: string): Promise<EstablecimientoDto>;
}
