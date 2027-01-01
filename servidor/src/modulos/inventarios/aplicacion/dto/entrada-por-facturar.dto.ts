import type { ClaseDeBaja } from '../../dominio/baja-por-facturar.js';
import type { OrigenDelCosto } from '../../dominio/estimacion-de-costo.js';
import type { SituacionDeLaEntrada } from '../../dominio/entrada-por-facturar.js';
import type { LoteNuevoSolicitado } from '../kardex/lote-nuevo.js';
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
  /** Solo lo escriben las órdenes de otro módulo, nunca la petición: su precio no es el del vale. */
  origen?: 'orden';
  exento?: boolean;
}

export interface RenglonPorFacturarSolicitado {
  articuloId: string;
  loteId: string | null;
  /** El lote de la etiqueta que todavía no está en el artículo. */
  loteNuevo?: LoteNuevoSolicitado | null;
  cantidad: string;
  unidadId: string | null;
  precio: PrecioSolicitado | null;
  lineaDeOrigenId?: string | null;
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
  /** Solo lo que espera precio o factura, sin tope. */
  soloPendientes?: boolean;
}

/** Lo que ya entró a la bodega de una entrada, y cuánto sigue sin factura. */
export interface PendientePorFacturarDto {
  movimientoId: string;
  articuloId: string;
  cantidad: string;
  porFacturar: string;
  /** La unidad en que se anotó; nula si no hubo conversión que mostrar. */
  unidadEscritaId: string | null;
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
  /** Como se anotó. */
  cantidadEscrita: string;
  unidadEscritaSimbolo: string;
  montoEscrito: string | null;
  /** Lo demás que se dijo del precio al anotar, para no perderlo al completarlo. */
  precioConIva: boolean;
  combustibleId: string | null;
  galones: string | null;
}

/** Un documento del libro ligado a la entrada; con él se desliga. */
export interface LigaDeLaEntradaDto {
  ligaId: string;
  documentoDeCompraId: string;
  fecha: string;
  movimientoId: string;
  cantidad: string;
  /** Lo que cobra el documento; nulo sin `costos.ver`. */
  costoFacturado: string | null;
}

/** Lo que nunca se facturará de la entrada; con `bajaId` se deshace. */
export interface BajaDeLaEntradaDto {
  bajaId: string;
  movimientoId: string;
  cantidad: string;
  claseDeBaja: ClaseDeBaja;
  motivo: string;
  soporte: string;
  fecha: string;
  /** La deuda que se quitó; nula sin `costos.ver`. */
  monto: string | null;
}

/** Una devolución vigente de la entrada, hecha antes de su factura; con su id se anula. */
export interface DevolucionDeLaEntradaDto {
  documentoId: string;
  numero: number;
  fecha: string;
  motivo: string | null;
  seLaLlevo: string | null;
}

export interface EntradaPorFacturarDto extends DocumentoDto {
  proveedorId: string;
  proveedorNombre: string;
  numeroDeVale: string | null;
  tieneFoto: boolean;
  /** La misma foto está en otro vale de la empresa (no dice cuál). */
  fotoRepetida: boolean;
  /** El día en que se anotó, para señalar lo anotado con fecha atrasada. */
  anotadaEl: string;
  /** Quien la anotó también le ligó la factura o la dio de baja. */
  mismaPersona: boolean;
  devoluciones: DevolucionDeLaEntradaDto[];
  situacion: SituacionDeLaEntrada;
  /** El IVA que vendrá con la factura; no está en ningún libro. Nulo sin `costos.ver`. */
  ivaEstimado: string | null;
  porFacturar: PendientePorFacturarDto[];
  sinPrecio: RenglonSinPrecioDto[];
  ligas: LigaDeLaEntradaDto[];
  bajas: BajaDeLaEntradaDto[];
}

/** «¿De qué entrada es?»: las entradas sin factura del proveedor de un documento del libro. */
export interface EntradasParaLigar {
  documentoDeCompraId: string;
  proveedorId: string;
  entradas: EntradaPorFacturarDto[];
}

export interface OpcionesParaAnotar {
  proveedores: { id: string; nombre: string }[];
  combustibles: { id: string; nombre: string }[];
}
