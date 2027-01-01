import type { ClaseDeProducto } from '../../dominio/productos.js';
import type { DatosDeReceta, DatosDeVersion, EstadoDeVersion, Rinde, SeHace } from '../../dominio/receta.js';

/** Lo que quien pide puede ver: sin `produccion.costos.ver` no salen sueldos, gas ni costos. */
export interface VistaDeRecetas {
  verCostos: boolean;
}

export interface SolicitudDeReceta extends DatosDeReceta {
  version: DatosDeVersion;
}

export interface FiltrosDeRecetas {
  incluirInactivas?: boolean;
  articuloId?: string;
}

export interface ArticuloDeRenglonDto {
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  cantidad: string;
  unidadId: string;
  unidadNombre: string;
  mermaPorcentaje: string;
  principal: boolean;
}

export interface RenglonDto {
  id: string;
  orden: number;
  nombre: string;
  veces: number;
  seEligeAlVender: boolean;
  sePuedeQuitar: boolean;
  esBase: boolean;
  articulos: ArticuloDeRenglonDto[];
}

export interface ProductoDeVersionDto {
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  unidadId: string;
  unidadNombre: string;
  clase: ClaseDeProducto;
  /** Falta sin `produccion.costos.ver`. */
  precioDeReferencia?: string | null;
  sinIva: boolean;
  usarSiemprePrecio: boolean;
  diasDeVida: number | null;
}

export interface VersionDto {
  id: string;
  numero: number;
  estado: EstadoDeVersion;
  vigenteDesde: string | null;
  rendimiento: string;
  unidadId: string;
  unidadNombre: string;
  /** Faltan sin `produccion.costos.ver`. */
  manoDeObra?: string;
  gastosIndirectos?: string;
  diasDeVida: number | null;
  preparacion: string | null;
  rendimientoNormal: string | null;
  /** La materia prima y los productos se cuentan en peso: lo normal es un porcentaje. */
  sePesaTodo?: boolean;
  renglones: RenglonDto[];
  /** Vacío con un solo producto. */
  productos: ProductoDeVersionDto[];
  /** Solo en la ficha y con `produccion.costos.ver`: al costo de hoy. */
  costoEsperado?: { total: string; porUnidad: string };
}

export interface RecetaDto {
  id: string;
  /** Nulo cuando da varios productos; entonces `articuloNombre` junta los principales. */
  articuloId: string | null;
  rinde: Rinde;
  articuloCodigo: string;
  articuloNombre: string;
  nombre: string;
  seHace: SeHace;
  copiadaDeId: string | null;
  activa: boolean;
  /** De la más nueva a la más antigua. */
  versiones: VersionDto[];
}

export interface RecetaEnListaDto {
  id: string;
  nombre: string;
  articuloId: string | null;
  rinde: Rinde;
  articuloNombre: string;
  seHace: SeHace;
  activa: boolean;
  /** La versión que rige hoy, si ya hay una. */
  versionVigente: number | null;
  tieneBorrador: boolean;
}
