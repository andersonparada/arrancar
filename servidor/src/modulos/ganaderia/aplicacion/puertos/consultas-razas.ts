import type { RazaDto } from '../dto/raza.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasRazas {
  listar(): Promise<RazaDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(razaId: string): Promise<RazaDto>;
}
