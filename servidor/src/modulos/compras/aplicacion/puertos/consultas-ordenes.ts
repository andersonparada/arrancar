import type { EstadoDeOrden } from '../../dominio/orden.js';
import type { OrdenDto, OrdenResumenDto, VersionDeOrdenDto } from '../dto/orden.dto.js';

export interface FiltroDeOrdenes {
  estado: EstadoDeOrden | null;
  proveedorId: string | null;
}

export interface ConsultasOrdenes {
  listar(filtro: FiltroDeOrdenes): Promise<OrdenResumenDto[]>;
  obtener(id: string): Promise<OrdenDto | null>;
  versiones(ordenId: string): Promise<VersionDeOrdenDto[]>;
}
