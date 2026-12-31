import type { TratamientoDeIva } from '../../../core/compartido/dominio/iva-estimado-de-compra.js';
import type { LineaPedida } from '../../dominio/linea-de-orden.js';
import type { AccionesDeOrden, DatosDeOrden, EstadoDeOrden } from '../../dominio/orden.js';

export interface SolicitudDeOrden extends DatosDeOrden {
  lineas: LineaPedida[];
}

export interface CorreccionDeOrden extends SolicitudDeOrden {
  /** La revisión que vio quien corrige. */
  revision: number;
}

export interface DesenlaceDto {
  usuarioId: string;
  en: string;
  motivo: string;
}

export interface LineaDeOrdenDto extends LineaPedida {
  id: string;
  numero: number;
  /** Nulos para quien no ve precios. */
  total: string | null;
  costo: string | null;
  tratamientoDeIva: TratamientoDeIva | null;
  /** El nombre de la unidad en que se pidió, si tiene una. */
  unidadNombre: string | null;
  cantidadCerrada: string;
  motivoDeCierre: string | null;
  /** Lo que ya llegó, menos lo devuelto antes de la factura. */
  recibida: string;
  /** Lo que cobran las facturas ligadas, menos las notas de crédito. */
  facturada: string;
  /** Lo que todavía se espera. */
  pendiente: string;
}

/** «25 de 40»: cuánto ha llegado. Con varias cosas, cuántas están completas. */
export interface AvanceDeOrden {
  lineas: number;
  completas: number;
  /** Solo con una línea. */
  recibida: string | null;
  pedida: string | null;
  unidadNombre: string | null;
}

export interface OrdenResumenDto {
  id: string;
  numero: number | null;
  anioDeNumero: number | null;
  estado: EstadoDeOrden;
  version: number;
  proveedorId: string;
  proveedorNombre: string;
  fecha: string;
  fechaEsperada: string | null;
  moneda: string;
  /** «40 Quintal de Urea, 2 × Flete»: para reconocerla en la lista. */
  productos: string;
  /** Nulo mientras no haya llegado nada. */
  avance: AvanceDeOrden | null;
  /** Nulos para quien no ve precios. */
  totalConIva: string | null;
  totalEnQuetzales: string | null;
}

export interface OrdenDto extends OrdenResumenDto, DatosDeOrden {
  proveedorNit: string | null;
  acciones: AccionesDeOrden;
  /** Se devuelve al corregir y al enviar. */
  revision: number;
  enviadaEn: string | null;
  tipoDeCambioOficial: string | null;
  cierre: DesenlaceDto | null;
  anulacion: DesenlaceDto | null;
  lineas: LineaDeOrdenDto[];
}

/** La copia de lo que se envió o se corrigió. */
export interface VersionDeOrdenDto {
  version: number;
  creadoEn: string;
  contenido: OrdenDto;
}
