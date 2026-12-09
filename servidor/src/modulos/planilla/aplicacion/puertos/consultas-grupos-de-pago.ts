import type { GrupoDePagoDto } from '../dto/grupo-de-pago.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasGruposDePago {
  listar(): Promise<GrupoDePagoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(grupoDePagoId: string): Promise<GrupoDePagoDto>;
}
