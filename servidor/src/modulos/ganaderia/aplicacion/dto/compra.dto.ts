import type { EstadoDeRegistro } from '../../dominio/tipos-de-salida.js';
import type { SolicitudDeAltaDeAnimal } from './solicitudes-de-animal.dto.js';
import type { DocumentoDeRespaldoDto } from './documento-de-respaldo.dto.js';

/** Un aviso que no impide guardar. */
export interface AvisoDeSalida {
  codigo: string;
  mensaje: string;
}

/**
 * Una compra de ganado tal como la ve la lista. Sin el permiso de ver compras con precios, el servidor quita
 * `precioTotal`, `precioIncluyeIva` y `moneda` (`diseno-ganaderia.md` §11.1).
 */
export interface CompraDto {
  id: string;
  numero: number;
  anioDeNumero: number;
  fecha: string;
  localidadId: string;
  proveedorId: string | null;
  proveedor: string;
  cabezas: number;
  pesoTotalKg: string | null;
  precioTotal?: string | null;
  moneda?: string | null;
  precioIncluyeIva?: boolean | null;
  guiaDeMovilizacion: string | null;
  fechaDeLaGuia: string | null;
  estado: EstadoDeRegistro;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
  observaciones: string | null;
  /** Fue de cabezas de lotes y no de animales con arete: la pantalla habla de «cabezas». */
  porLotes: boolean;
  /** Cuántas líneas del libro de compras la alimentan. */
  lineasDelLibro: number;
}

export interface LineaDeCompraDto {
  id: string;
  lineaDeDocumentoId: string;
  documentoDeCompraId: string;
}

export interface AnimalDeCompraDto {
  id: string;
  arete: string | null;
  categoria: string;
  estado: string;
}

export interface LineaDeLoteComprada {
  loteId: string;
  categoria: string;
  cabezas: number;
  pesoTotalKg: string | null;
}

export interface FichaDeCompraDto extends CompraDto {
  animales: AnimalDeCompraDto[];
  lineasDeLote?: (LineaDeLoteComprada & { loteCodigo: string })[];
  lineas: LineaDeCompraDto[];
  documentos: DocumentoDeRespaldoDto[];
}

/** Un animal que entra por la compra: la finca, la fecha de alta, el origen y la propiedad los pone la compra. */
export type SolicitudDeAnimalComprado = Omit<
  SolicitudDeAltaDeAnimal,
  'origen' | 'fechaDeAlta' | 'localidadId' | 'propiedad' | 'propietarioId' | 'propietario' | 'porcentajePropio'
>;

export interface LineaDelLibroSolicitada {
  lineaDeDocumentoId: string;
  documentoDeCompraId: string;
}

export interface SolicitudDeCompra {
  /** Obligatoria con cabezas de lote: repetirla no las cuenta dos veces. */
  claveDeCaptura?: string | null;
  fecha: string;
  localidadId: string;
  proveedorId: string | null;
  /** El nombre del vendedor sin registrar; con `proveedorId` se ignora (el nombre sale del tercero). */
  proveedor: string | null;
  pesoTotalKg: string | null;
  precioTotal: string | null;
  moneda: string | null;
  precioIncluyeIva: boolean | null;
  guiaDeMovilizacion: string | null;
  fechaDeLaGuia: string | null;
  observaciones: string | null;
  animales: SolicitudDeAnimalComprado[];
  /** Cabezas que entran a lotes por cabezas; una compra lleva esto o animales, no los dos. */
  lineasDeLote?: LineaDeLoteComprada[];
  lineasDelLibro: LineaDelLibroSolicitada[];
}

export interface SolicitudDeLineasDeCompra {
  lineas: LineaDelLibroSolicitada[];
}

export interface SolicitudDeAnulacion {
  motivo: string;
}

/** Lo que responde registrar una compra: la compra y lo que conviene avisar. */
export interface ResultadoDeCompra {
  compra: FichaDeCompraDto;
  avisos: AvisoDeSalida[];
}

export interface FiltroDeCompras {
  /** Máximo de filas; sin él, 500 (los reportes piden más). */
  limite?: number;
  localidadId?: string;
  estado?: EstadoDeRegistro;
  desde?: string;
  hasta?: string;
  proveedorId?: string;
  /** Solo las que no tienen ninguna línea del Libro de compras ligada. */
  sinFactura?: boolean;
}

/** Una línea vigente del Libro de compras que todavía no alimenta ninguna compra de ganado, para elegirla al ligar. */
export interface LineaDelLibroParaLigarDto {
  lineaDeDocumentoId: string;
  documentoDeCompraId: string;
  numeroDeLinea: number;
  descripcion: string | null;
  total: string;
  proveedorId: string;
  proveedor: string;
  serie: string | null;
  numeroDelDocumento: string;
  fechaDeEmision: string;
}

export interface FiltroDeLineasDelLibro {
  terceroId?: string;
  /** Parte del nombre del proveedor que emitió el documento. */
  texto?: string;
  desde?: string;
  hasta?: string;
}
