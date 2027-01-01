import type { BodegaDeCapturaDto, OtroArticuloDto, UltimaCapturaDto } from '../dto/captura.dto.js';
import type { FiltrosDeOrdenes, OrdenDto, OrdenEnListaDto } from '../dto/orden.dto.js';

export interface ConsultasDeOrdenes {
  listar(filtros: FiltrosDeOrdenes): Promise<OrdenEnListaDto[]>;
  /** La ficha con sus costos; `null` si no existe o no se ven sus dos bodegas. */
  obtener(id: string): Promise<OrdenDto | null>;
  /** Nulo si el usuario no la ve. */
  nombreDeBodega(id: string): Promise<string | null>;
  /** Las bodegas activas que el usuario ve, por nombre. */
  bodegasActivas(): Promise<BodegaDeCapturaDto[]>;
  /** La receta y las bodegas del último lote anotado que se ve; `null` si no hay ninguno. */
  ultimaCaptura(): Promise<UltimaCapturaDto | null>;
  nombresDeArticulos(ids: readonly string[]): Promise<Map<string, string>>;
  /** Los artículos activos que llevan existencia, por nombre, con su unidad base. */
  articulosConExistencia(): Promise<OtroArticuloDto[]>;
  /** Los litros que caben en una de cada unidad de volumen; las demás no salen. */
  litrosPorUnidad(unidadIds: readonly string[]): Promise<Map<string, string>>;
  /** Lo que hay de un artículo en una bodega, en su unidad base. */
  existenciaEn(bodegaId: string, articuloId: string): Promise<string>;
  loteDelMovimiento(movimientoId: string): Promise<string | null>;
  /** Los lotes sin anular hechos hasta esa fecha que tienen una pérdida rechazada. */
  conPerdidaRechazada(hasta: string): Promise<Array<{ numero: number; anio: number }>>;
}
