import type { PuestoDto } from '../dto/puesto.dto.js';

/**
 * Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. Traen **todos** los montos: quien
 * entrega el resultado al usuario los pasa por `proyectarMontosDelPuesto`.
 */
export interface ConsultasPuestos {
  /** Ordenados por nombre. */
  listar(): Promise<PuestoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(puestoId: string): Promise<PuestoDto>;
  /**
   * ¿Está activo el departamento?
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   */
  departamentoEstaActivo(departamentoId: string): Promise<boolean>;
}
