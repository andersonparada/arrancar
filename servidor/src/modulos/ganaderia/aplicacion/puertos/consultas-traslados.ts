import type { FichaDeTrasladoDto, FiltroDeTraslados, TrasladoDto } from '../dto/traslado.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasTraslados {
  listar(filtro: FiltroDeTraslados): Promise<TrasladoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el operador no ve ninguna de sus dos fincas. */
  ficha(trasladoId: string): Promise<FichaDeTrasladoDto>;
}
