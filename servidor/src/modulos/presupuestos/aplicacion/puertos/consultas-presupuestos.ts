import type { CambioDto, PresupuestoConRenglonesDto, PresupuestoDto, RenglonDto } from '../dto/presupuesto.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasPresupuestos {
  listar(): Promise<PresupuestoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(presupuestoId: string): Promise<PresupuestoConRenglonesDto>;
  renglones(presupuestoId: string): Promise<RenglonDto[]>;
  cambios(presupuestoId: string): Promise<CambioDto[]>;
}
