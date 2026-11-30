import type { EstadoDeInventario } from '../../dominio/inventario.js';
import type { LineaParaProponer } from '../../dominio/propuestas-de-inventario.js';
import type {
  ConteoDeInventarioDto,
  InventarioDto,
  InventarioResumenDto,
  LineaDeInventarioDto,
  SobranteDeInventarioDto,
} from '../dto/inventario.dto.js';

/** Una línea con lo que hace falta para proponer, y el estado del inventario al que pertenece. */
export interface LineaConEstadoDelInventario extends LineaParaProponer {
  estadoDelInventario: EstadoDeInventario;
}

/** Lecturas de los inventarios físicos. */
export interface ConsultasInventarios {
  listar(filtro: { estado?: EstadoDeInventario }): Promise<InventarioResumenDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(id: string): Promise<InventarioDto>;
  /** Una línea tal como se muestra, con el nombre de la localidad donde se encontró. */
  lineaContada(inventarioId: string, activoId: string): Promise<LineaDeInventarioDto>;
  sobrante(id: string): Promise<SobranteDeInventarioDto>;
  conteo(inventarioId: string): Promise<ConteoDeInventarioDto>;
  /** Las líneas del inventario con el estado actual de cada activo, para proponer y para anotar los sobrantes. */
  lineasParaProponer(inventarioId: string): Promise<LineaParaProponer[]>;
  /** Una línea con el estado del inventario: valida las bajas y traslados que se ligan a él. */
  lineaParaProponer(inventarioId: string, activoId: string): Promise<LineaConEstadoDelInventario | null>;
}

/** Un activo tal como lo ve el conteo. */
export interface ActivoLeido {
  id: string;
  codigo: string;
  descripcion: string;
  localidadId: string | null;
  cantidad: number;
}

/** De dónde sale la lista esperada y a quién se refiere un código o un id leído. */
export interface LectorDeActivosDelInventario {
  /** Los activos no dados de baja de la localidad (o de toda la empresa si es `null`), con su cantidad. */
  esperados(localidadId: string | null): Promise<{ activoId: string; cantidad: number }[]>;
  /** Por id (el del QR) o por código; `null` si no existe en la empresa. */
  buscar(referencia: { activoId?: string; codigo?: string }): Promise<ActivoLeido | null>;
}
