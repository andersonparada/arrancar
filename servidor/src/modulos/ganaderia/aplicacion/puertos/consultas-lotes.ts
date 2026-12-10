import type { FichaDeLoteDto, LoteDto } from '../dto/lote.dto.js';

/** Con qué se filtra la lista de lotes. */
export interface FiltroDeLotes {
  localidadId?: string;
  estado?: 'abierto' | 'cerrado';
}

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasLotes {
  listar(filtro?: FiltroDeLotes): Promise<LoteDto[]>;
  /** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
  obtener(loteId: string): Promise<LoteDto>;
  /** El lote con los animales que tiene hoy. @throws RecursoNoEncontrado como `obtener`. */
  ficha(loteId: string): Promise<FichaDeLoteDto>;
}
