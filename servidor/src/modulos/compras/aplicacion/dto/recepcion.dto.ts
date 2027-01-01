import type { LoteNuevo } from '../puertos/bodega.js';
import type { EstadoDeRecepcion } from '../../dominio/estados-de-recepcion.js';
import type { LineaRecibida } from '../../dominio/recepcion.js';

export interface LineaPorAnotar extends LineaRecibida {
  loteId: string | null;
  loteNuevo: LoteNuevo | null;
}

export interface SolicitudDeRecepcion {
  /** La revisión de la orden que vio quien recibe. */
  revision: number;
  fecha: string;
  bodegaId: string | null;
  recibio: string | null;
  numeroDeVale: string | null;
  observaciones: string | null;
  claveDeIdempotencia: string;
  lineas: LineaPorAnotar[];
}

export interface LineaDeRecepcionDto {
  lineaDeOrdenId: string;
  descripcion: string;
  unidadNombre: string | null;
  cantidad: string;
  cantidadRechazada: string;
}

/** Un recibo anotado; nunca lleva precios. */
export interface RecepcionDto {
  id: string;
  ordenId: string;
  fecha: string;
  estado: EstadoDeRecepcion;
  recibio: string | null;
  numeroDeVale: string | null;
  observaciones: string | null;
  registradaEn: string;
  /** La anotó quien pidió la orden. */
  mismaPersona: boolean;
  documentoDeInventarioId: string | null;
  motivoDeAnulacion: string | null;
  lineas: LineaDeRecepcionDto[];
}

export interface RecepcionAnotadaDto {
  recepcion: RecepcionDto;
  avisos: string[];
}

export interface LoteDisponibleDto {
  id: string;
  codigo: string;
  fechaDeVencimiento: string | null;
}

export interface LineaPorRecibirDto {
  lineaId: string;
  descripcion: string;
  unidadNombre: string | null;
  tipo: 'bien' | 'servicio';
  cantidad: string;
  recibida: string;
  pendiente: string;
  entraABodega: boolean;
  manejaLotes: boolean;
  pideVencimiento: boolean;
  lotes: LoteDisponibleDto[];
}

/** Lo que la pantalla de recibir necesita; sin precios. */
export interface PorRecibirDto {
  revision: number;
  proveedorNombre: string;
  lineas: LineaPorRecibirDto[];
  bodegas: { id: string; nombre: string }[];
}
