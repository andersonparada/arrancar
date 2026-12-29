import type { FiltrosDeOrdenes, OrdenDto, OrdenEnListaDto } from '../dto/orden.dto.js';

export interface ConsultasDeOrdenes {
  listar(filtros: FiltrosDeOrdenes): Promise<OrdenEnListaDto[]>;
  /** La ficha con sus costos; `null` si no existe o no se ven sus dos bodegas. */
  obtener(id: string): Promise<OrdenDto | null>;
  /** Nulo si el usuario no la ve. */
  nombreDeBodega(id: string): Promise<string | null>;
  nombresDeArticulos(ids: readonly string[]): Promise<Map<string, string>>;
  loteDelMovimiento(movimientoId: string): Promise<string | null>;
  /** Los lotes sin anular hechos hasta esa fecha que tienen una pérdida rechazada. */
  conPerdidaRechazada(hasta: string): Promise<Array<{ numero: number; anio: number }>>;
}
