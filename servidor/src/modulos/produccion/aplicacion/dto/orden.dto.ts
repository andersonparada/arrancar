import type { CausaDePerdida } from '../../dominio/consumos.js';
import type { EstadoDeOrden } from '../../dominio/orden.js';
import type { ClaseDeProducto, OrigenDelPrecio } from '../../dominio/productos.js';
import type { Rinde } from '../../dominio/receta.js';

export interface VistaDeOrdenes {
  verCostos: boolean;
}

/** Los permisos de Inventarios de quien pide, sacados de su sesión: deciden qué se hace con las pérdidas. */
export interface PermisosDePerdidas {
  puedeAprobar: boolean;
  puedeAnular: boolean;
}

export interface ConsumoSolicitado {
  renglonId: string | null;
  articuloId: string;
  loteId: string | null;
  /** La unidad en que vienen `usada` y `perdida`; sin ella, la base del artículo. */
  unidadId: string | null;
  usada: string;
  perdida: string;
  causa: CausaDePerdida | null;
  diferenciaConfirmada: boolean;
  nota: string | null;
}

/** Algo que salió de un lote de una receta que da varios productos. */
export interface ProductoSolicitado {
  articuloId: string;
  /** La unidad en que vienen las cantidades; sin ella, la de la receta o, si no está en ella, la base. */
  unidadId: string | null;
  /** Solo para lo que no está en la receta. */
  clase: ClaseDeProducto | null;
  cantidadBuena: string;
  cantidadDanada: string;
  causaDelDanado: CausaDePerdida | null;
  venceEl: string | null;
}

export interface SolicitudDeOrden {
  claveDeCaptura: string;
  recetaId: string;
  fecha: string;
  bodegaDeInsumosId: string;
  bodegaDeProductoId: string;
  /** Nulas con varios productos: lo preparado lo calcula el servidor y lo que salió va en `productos`. */
  cantidadPreparada: string | null;
  cantidadProducida: string | null;
  cantidadDanada: string;
  causaDelDanado: CausaDePerdida | null;
  manoDeObra: string | null;
  gastosIndirectos: string | null;
  codigoDeLote: string | null;
  venceEl: string | null;
  diferenciaConfirmada: boolean;
  notaDeDiferencia: string | null;
  consumos: ConsumoSolicitado[];
  productos?: ProductoSolicitado[];
}

export interface FiltrosDeOrdenes {
  desde?: string;
  hasta?: string;
  estado?: EstadoDeOrden;
}

export interface ConsumoDto {
  renglonId: string | null;
  articuloId: string;
  articuloNombre: string;
  loteId: string | null;
  loteCodigo: string | null;
  unidadNombre: string;
  cantidadEsperada: string;
  cantidadUsada: string;
  cantidadPerdida: string;
  nota: string | null;
  costo?: string;
  unidadId: string;
  /** La materia prima de una receta que da varios productos. */
  esBase: boolean;
}

export interface PerdidaDto {
  ajusteId: string;
  numero: number;
  estado: 'por_aprobar' | 'aprobado' | 'rechazado' | 'anulado';
}

export interface ProductoDeOrdenDto {
  articuloId: string;
  articuloNombre: string;
  unidadNombre: string;
  unidadBaseNombre: string;
  clase: ClaseDeProducto;
  cantidadBuena: string;
  cantidadDanada: string;
  /** Lo que entró a bodega, en la unidad base. */
  cantidadEnBase: string;
  loteId: string | null;
  loteCodigo: string | null;
  venceEl: string | null;
  /** Faltan sin ver costos; `costo` ya incluye lo puesto al día. */
  costo?: string;
  costoPorUnidad?: string;
  precioUsado?: string | null;
  origenDelPrecio?: OrigenDelPrecio | null;
}

export interface CostosDeOrdenDto {
  manoDeObra: string;
  gastosIndirectos: string;
  costoDeInsumos: string;
  costoTotal: string;
  costoEsperado: string;
  /** Por cada uno de los que salieron; nulo si se perdió todo. */
  costoPorUnidad: string | null;
  /** Lo que se puso al día después de guardar; `costoActual` ya lo incluye. */
  cambiosPuestosAlDia: string;
  costoActual: string;
  costoActualPorUnidad: string | null;
  porPonerAlDia: string;
  /** Con varios productos: al guardar, lo de poco valor valía más que todo el lote. */
  sobrantesValenMasQueElLote: boolean;
}

export interface OrdenEnListaDto {
  id: string;
  anio: number;
  numero: number;
  fecha: string;
  estado: EstadoDeOrden;
  recetaNombre: string;
  rinde: Rinde;
  articuloNombre: string;
  unidadNombre: string;
  /** Con varios productos es lo usado de la materia prima, y `cantidadProducida` es cero. */
  cantidadPreparada: string;
  cantidadProducida: string;
  cantidadDanada: string;
}

export interface OrdenDto extends OrdenEnListaDto {
  recetaId: string;
  versionNumero: number;
  /** Nulo cuando la receta da varios productos. */
  articuloId: string | null;
  bodegaDeInsumosId: string;
  bodegaDeInsumosNombre: string;
  bodegaDeProductoId: string;
  bodegaDeProductoNombre: string;
  loteId: string | null;
  loteCodigo: string | null;
  venceEl: string | null;
  diferenciaConfirmada: boolean;
  notaDeDiferencia: string | null;
  motivoDeAnulacion: string | null;
  consumos: ConsumoDto[];
  productos: ProductoDeOrdenDto[];
  /** Solo en la ficha de un lote de varios productos en que todo se pesa, en libras. */
  pesos?: { entraron: string; salieron: string } | null;
  perdidas: PerdidaDto[];
  /** Alguna pérdida se rechazó y lo apartado volvió a contar como existente. */
  perdidaRechazada: boolean;
  costos?: CostosDeOrdenDto;
}
