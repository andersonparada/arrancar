import type { EstadoDeRegistro, ModuloDeDocumentoDeVenta } from '../../dominio/tipos-de-salida.js';
import type { AvisoDeSalida } from './compra.dto.js';
import type { BajaDto } from './baja.dto.js';
import type { DocumentoDeRespaldoDto } from './documento-de-respaldo.dto.js';

/**
 * Una venta de ganado tal como la ve la lista. Sin el permiso de ver ventas con precios, el servidor quita
 * `precioPorKg`, `precioTotal` y `moneda` (`diseno-ganaderia.md` §11.1).
 */
export interface VentaDto {
  id: string;
  numero: number;
  anioDeNumero: number;
  fecha: string;
  localidadId: string;
  clienteId: string | null;
  cliente: string;
  cabezas: number;
  pesoTotalKg: string | null;
  precioPorKg?: string | null;
  precioTotal?: string | null;
  moneda?: string | null;
  guiaDeMovilizacion: string | null;
  fechaDeLaGuia: string | null;
  /** Fue de cabezas de lotes y no de animales con arete: la pantalla habla de «cabezas». */
  porLotes: boolean;
  moduloDelDocumento: ModuloDeDocumentoDeVenta | null;
  documentoDeVentaId: string | null;
  ligadaEn: string | null;
  documentoAnulado: boolean;
  estado: EstadoDeRegistro;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
  observaciones: string | null;
  /** Vigente y sin documento que valga: la ley exige el documento al entregar el ganado (aparece desde el día siguiente). */
  sinDocumento: boolean;
  /** Solo si la venta tiene documento y se pudo leer. */
  documentoLigado?: DocumentoLigadoDto;
  /** Días desde la venta, si está sin documento. */
  diasSinDocumento: number | null;
  /** Pasó `ganaderia.ventas.dias_para_ligar_documento` sin documento. */
  enRojo: boolean;
}

/** La venta de una baja, para quien ve bajas pero quizá no ventas: sin el permiso, el servidor quita los precios. */
export type VentaResumidaDto = Pick<
  VentaDto,
  'id' | 'numero' | 'anioDeNumero' | 'fecha' | 'cliente' | 'cabezas' | 'precioPorKg' | 'precioTotal' | 'moneda'
>;

/** El documento ligado, como lo reconoce la persona, y en qué no coincide con la venta. */
export interface DocumentoLigadoDto {
  numero: string;
  /** La factura de una venta de Ventas y cobros, si la tiene y su número es otro. */
  factura: string | null;
  fecha: string;
  cliente: string;
  /** Nulos sin permiso de ver las ventas del módulo dueño. */
  total: string | null;
  moneda: string | null;
  otroComprador: boolean;
  otroMonto: boolean;
}

export interface FichaDeVentaDto extends VentaDto {
  bajas: BajaDto[];
  documentos: DocumentoDeRespaldoDto[];
}

export interface LineaDeLoteVendida {
  loteId: string;
  categoria: string;
  cabezas: number;
}

/** Lo que cambia de un animal al venderse; el peso, el precio y la guía son de toda la venta. */
export interface SolicitudDeVenta {
  /** Obligatoria con cabezas de lote: repetirla no las cuenta dos veces. */
  claveDeCaptura?: string | null;
  fecha: string;
  animalIds: string[];
  /** Cabezas de lotes por cabezas; una venta lleva esto o animales, no los dos. */
  lineasDeLote?: LineaDeLoteVendida[];
  clienteId: string | null;
  /** El nombre del comprador sin registrar; con `clienteId` se ignora (el nombre sale del tercero). */
  cliente: string | null;
  pesoTotalKg: string | null;
  precioPorKg: string | null;
  precioTotal: string | null;
  moneda: string | null;
  guiaDeMovilizacion: string | null;
  fechaDeLaGuia: string | null;
  observaciones: string | null;
  forzarRetiro: { motivo: string } | null;
}

/** Cómo se encuentra el documento de venta: por la autorización FEL o por el número de la venta de control y su fecha. */
export interface SolicitudDeLigaDeVenta {
  modulo: ModuloDeDocumentoDeVenta;
  referencia: string;
  fecha: string | null;
}

/** Lo que responde registrar una venta: la venta y lo que conviene avisar. */
export interface ResultadoDeVenta {
  venta: FichaDeVentaDto;
  avisos: AvisoDeSalida[];
}

export interface FiltroDeVentas {
  localidadId?: string;
  estado?: EstadoDeRegistro;
  desde?: string;
  hasta?: string;
  clienteId?: string;
  /** Solo las vigentes sin documento que valga y de un día anterior a `hoy` (la ley exige el documento al entregar). */
  sinDocumento?: boolean;
  /** Lo pone el caso de uso (el día de la empresa) para `sinDocumento`. */
  hoy?: string;
  /** Máximo de filas; sin él, 500 (los reportes piden más). */
  limite?: number;
}

/** Un documento que se puede elegir para ligarlo; `total` y `moneda` son nulos para quien no ve las ventas. */
export interface DocumentoParaLigarDto {
  /** Lo que se manda al ligar, junto con la fecha. */
  referencia: string;
  numero: string;
  fecha: string;
  cliente: string;
  delCliente: boolean;
  total: string | null;
  moneda: string | null;
}

export interface DocumentosParaLigarDto {
  documentos: DocumentoParaLigarDto[];
}
