import type { CausaDePerdida } from '../../dominio/consumos.js';
import type { EstadoDeOrden } from '../../dominio/orden.js';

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

export interface SolicitudDeOrden {
  claveDeCaptura: string;
  recetaId: string;
  fecha: string;
  bodegaDeInsumosId: string;
  bodegaDeProductoId: string;
  cantidadPreparada: string;
  cantidadProducida: string;
  cantidadDanada: string;
  causaDelDanado: CausaDePerdida | null;
  manoDeObra: string | null;
  gastosIndirectos: string | null;
  codigoDeLote: string | null;
  venceEl: string | null;
  diferenciaConfirmada: boolean;
  notaDeDiferencia: string | null;
  consumos: ConsumoSolicitado[];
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
}

export interface PerdidaDto {
  ajusteId: string;
  numero: number;
  estado: 'por_aprobar' | 'aprobado' | 'rechazado' | 'anulado';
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
}

export interface OrdenEnListaDto {
  id: string;
  anio: number;
  numero: number;
  fecha: string;
  estado: EstadoDeOrden;
  recetaNombre: string;
  articuloNombre: string;
  unidadNombre: string;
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
  cantidadPreparada: string;
  loteId: string | null;
  loteCodigo: string | null;
  venceEl: string | null;
  diferenciaConfirmada: boolean;
  notaDeDiferencia: string | null;
  motivoDeAnulacion: string | null;
  consumos: ConsumoDto[];
  perdidas: PerdidaDto[];
  /** Alguna pérdida se rechazó y lo apartado volvió a contar como existente. */
  perdidaRechazada: boolean;
  costos?: CostosDeOrdenDto;
}
