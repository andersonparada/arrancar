import type { GrupoDePagoDto } from '../dto/grupo-de-pago.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasGruposDePago {
  listar(): Promise<GrupoDePagoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(grupoDePagoId: string): Promise<GrupoDePagoDto>;
  /** ¿Alguna condición del grupo es de una localidad distinta de la dada? */
  hayCondicionesDeOtraLocalidad(grupoDePagoId: string, localidadId: string): Promise<boolean>;
  /** ¿Tiene planillas calculadas, aprobadas o pagadas, o goces vigentes? Con ellos su semana no se mueve. */
  semanaYaUsada(grupoDePagoId: string): Promise<boolean>;
}
