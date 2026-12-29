import type { OrigenDelCosto } from '../../dominio/estimacion-de-costo.js';
import type { SituacionDeLaEntrada } from '../../dominio/entrada-por-facturar.js';
import type { DocumentoDto, EstadoDeDocumentoFiltrado } from './documento.dto.js';

export interface CombustibleDelPrecio {
  combustibleId: string;
  galones: string;
}

/** El precio de una línea, como lo dice el vale: su total, y los galones si es combustible. */
export interface PrecioSolicitado {
  monto: string;
  precioConIva: boolean;
  combustible: CombustibleDelPrecio | null;
}

export interface RenglonPorFacturarSolicitado {
  articuloId: string;
  loteId: string | null;
  cantidad: string;
  unidadId: string | null;
  precio: PrecioSolicitado | null;
}

export interface SolicitudDeEntradaPorFacturar {
  fecha: string;
  bodegaId: string;
  proveedorId: string;
  numeroDeVale: string | null;
  recibidoPor: string | null;
  observaciones: string | null;
  claveDeIdempotencia: string;
  renglones: RenglonPorFacturarSolicitado[];
}

export interface SolicitudDePrecio {
  precios: (PrecioSolicitado & { orden: number })[];
}

export interface SolicitudDeDevolucionPorFacturar {
  fecha: string;
  motivo: string;
  seLaLlevo: string;
  observaciones: string | null;
  claveDeIdempotencia: string;
  renglones: { movimientoDeEntradaId: string; cantidad: string; unidadId: string | null }[];
}

export interface FiltrosDeEntradasPorFacturar {
  proveedorId?: string;
  bodegaId?: string;
  estado?: EstadoDeDocumentoFiltrado;
}

/** Lo que ya entró a la bodega de una entrada, y cuánto sigue sin factura. */
export interface PendientePorFacturarDto {
  movimientoId: string;
  articuloId: string;
  cantidad: string;
  porFacturar: string;
  origenDelCosto: OrigenDelCosto;
}

/** Lo anotado de una entrada a la que le falta el precio. */
export interface RenglonSinPrecioDto {
  orden: number;
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  /** En la unidad base. */
  cantidad: string;
  unidadBaseNombre: string;
  montoEscrito: string | null;
}

export interface EntradaPorFacturarDto extends DocumentoDto {
  proveedorId: string;
  proveedorNombre: string;
  numeroDeVale: string | null;
  tieneFoto: boolean;
  situacion: SituacionDeLaEntrada;
  /** El IVA que vendrá con la factura; no está en ningún libro. Nulo sin `costos.ver`. */
  ivaEstimado: string | null;
  porFacturar: PendientePorFacturarDto[];
  sinPrecio: RenglonSinPrecioDto[];
}

export interface OpcionesParaAnotar {
  proveedores: { id: string; nombre: string }[];
  combustibles: { id: string; nombre: string }[];
}
