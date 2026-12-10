import type { FiestaLocalDto } from '../dto/fiesta-local.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasFiestasLocales {
  /** Ordenadas por localidad y nombre; solo las de las localidades que el operador ve. */
  listar(): Promise<FiestaLocalDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa o de una localidad que el operador ve. */
  obtener(fiestaLocalId: string): Promise<FiestaLocalDto>;
  /**
   * ¿La localidad está activa?
   * @throws RecursoNoEncontrado si no existe o el operador no la ve.
   */
  localidadEstaActiva(localidadId: string): Promise<boolean>;
}
