import type { TratamientoDeIva } from '../../core/compartido/dominio/iva-estimado-de-compra.js';

export const TIPOS_DE_LINEA = ['bien', 'servicio'] as const;
export type TipoDeLinea = (typeof TIPOS_DE_LINEA)[number];

export const DESTINOS_DEL_COSTO = ['gasto', 'inventario', 'activo_fijo'] as const;
export type DestinoDelCosto = (typeof DESTINOS_DEL_COSTO)[number];

export const LARGO_DE_LA_DESCRIPCION = 300;
export const MAXIMO_DE_LINEAS = 200;

/** Los galones de un combustible: el IDP sale de ellos y va al costo. */
export interface CombustiblePedido {
  combustibleId: string;
  galones: string;
}

/** Lo que el usuario escribe de una línea. */
export interface LineaPedida {
  /** La línea guardada que se corrige; sin él es nueva. */
  id?: string | null;
  tipo: TipoDeLinea;
  destinoDelCosto: DestinoDelCosto;
  conceptoId: string;
  descripcion: string;
  /** Nulos: se puede pedir algo que todavía no está en el catálogo. */
  articuloId: string | null;
  unidadId: string | null;
  cantidad: string;
  /** Nulo: sin precio pactado. */
  precioUnitario: string | null;
  /** Lo que se cree que costará toda la línea, cuando no hay precio pactado. */
  montoEstimado: string | null;
  precioConIva: boolean;
  exento: boolean;
  combustible: CombustiblePedido | null;
}

/** La línea con lo que calculó el servidor; los montos, en centavos de la moneda de la orden. */
export interface LineaDeOrden extends LineaPedida {
  id: string;
  numero: number;
  /** Lo que se espera pagar, con IVA; cero si no hay precio ni estimado. */
  total: number;
  /** Sin el IVA que se podrá acreditar. */
  costo: number;
  tratamientoDeIva: TratamientoDeIva;
  /** Lo que ya no se espera recibir. */
  cantidadCerrada: string;
  motivoDeCierre: string | null;
}
