import type { TipoDeLaborDto, SolicitudDeTipoDeLabor } from '../dto/tipo-de-labor.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasTiposDeLabor {
  listar(): Promise<TipoDeLaborDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(tipoDeLaborId: string): Promise<TipoDeLaborDto>;
  /** @throws RecursoNoEncontrado si algo que se eligió no existe o es ajeno. */
  exigirReferencias(solicitud: SolicitudDeTipoDeLabor): Promise<void>;
}
