import type { CambioDto, PresupuestoConRenglonesDto, PresupuestoDto, RenglonDto } from '../dto/presupuesto.dto.js';

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasPresupuestos {
  listar(): Promise<PresupuestoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(presupuestoId: string): Promise<PresupuestoConRenglonesDto>;
  renglones(presupuestoId: string): Promise<RenglonDto[]>;
  /** Uno solo, sin leer los demás; `null` si no es de ese presupuesto. */
  renglon(presupuestoId: string, renglonId: string): Promise<RenglonDto | null>;
  cambios(presupuestoId: string): Promise<CambioDto[]>;
}
