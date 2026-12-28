import type { EstadoDeAplicacion, ViaDeAplicacion } from '../../dominio/aplicacion-sanitaria.js';
import type { UnidadDeDosis } from '../../dominio/producto-sanitario.js';
import type { DescargaSolicitada } from './descarga.dto.js';

/** Una aplicación tal como la ven la lista y la ficha. */
export interface AplicacionDto {
  id: string;
  animalId: string | null;
  arete: string | null;
  /** En las de cabezas de un lote: cuál y cuántas. */
  loteId?: string | null;
  loteCodigo?: string | null;
  cabezas?: number | null;
  fecha: string;
  productoId: string;
  productoNombre: string;
  motivo: string | null;
  dosis: string | null;
  unidadDeDosis: UnidadDeDosis | null;
  via: ViaDeAplicacion | null;
  aplicadoPor: string | null;
  retiroDeLecheHasta: string | null;
  retiroDeCarneHasta: string | null;
  diasDeRetiroDeHuevos: number | null;
  retiroDeHuevosHasta: string | null;
  jornadaId: string | null;
  documentoDeInventarioId: string | null;
  estado: EstadoDeAplicacion;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
}

/**
 * Lo que se recibe para registrar una aplicación, ya validado en su forma. Los días de retiro son opcionales: sin ellos
 * se toman los del producto; con ellos manda lo que dice la etiqueta del frasco.
 */
export interface SolicitudDeAplicacion {
  animalId: string;
  fecha: string;
  productoId: string;
  motivo: string | null;
  dosis: string | null;
  unidadDeDosis: UnidadDeDosis | null;
  via: ViaDeAplicacion | null;
  aplicadoPor: string | null;
  diasDeRetiroDeLeche: number | null;
  diasDeRetiroDeCarne: number | null;
  /** Solo en la de un lote de aves. */
  diasDeRetiroDeHuevos?: number | null;
  jornadaId: string | null;
  claveDeCaptura: string | null;
  /** Si viene, descarga el producto (su artículo ligado) de esa bodega en la misma transacción (GAN-10). */
  descarga?: DescargaSolicitada | null;
}

/** La serie de una jornada: hasta 1,000 aplicaciones que se guardan todas o ninguna. */
export interface SolicitudDeAplicacionesEnSerie {
  jornadaId: string | null;
  aplicaciones: Omit<SolicitudDeAplicacion, 'jornadaId'>[];
}

/** Lo que devuelve registrar una aplicación: la aplicación y si era el reintento de una ya guardada. */
export interface AplicacionRegistradaDto {
  aplicacion: AplicacionDto;
  repetido: boolean;
}

export interface SolicitudDeAnulacionDeAplicacion {
  motivo: string;
}

export interface FiltroDeAplicaciones {
  animalId?: string;
  loteId?: string;
  productoId?: string;
  jornadaId?: string;
  desde?: string;
  hasta?: string;
}

/** La clase de retiro que se pide en la lista «En retiro». */
export type ClaseDeRetiro = 'leche' | 'carne';

export interface FiltroDeEnRetiro {
  clase?: ClaseDeRetiro;
  localidadId?: string;
  especie?: string;
}

/** La aplicación vigente que más dura el retiro de leche de un animal en una fecha. */
export interface RetiroDeLecheVigenteDto {
  aplicacionId: string;
  productoId: string;
  productoNombre: string;
  /** La fecha de la aplicación y hasta cuándo dura el retiro (el último día todavía cuenta). */
  aplicadaEl: string;
  retiroDeLecheHasta: string;
}

/** La aplicación vigente que más dura el retiro de carne de un animal en una fecha. */
export interface RetiroDeCarneVigenteDto {
  /** Nula cuando el retiro lo heredaron las cabezas que llegaron a un lote. */
  aplicacionId: string | null;
  productoId: string;
  productoNombre: string;
  /** La fecha de la aplicación y hasta cuándo dura el retiro (el último día todavía cuenta). */
  aplicadaEl: string;
  retiroDeCarneHasta: string;
}

/** El retiro de huevos vigente de un lote que más dura. */
export interface RetiroDeHuevosVigenteDto extends Omit<RetiroDeCarneVigenteDto, 'retiroDeCarneHasta'> {
  retiroDeHuevosHasta: string;
}

/** Lo que se recibe para aplicar un producto a cabezas de un lote. */
export type SolicitudDeAplicacionDeLote = Omit<SolicitudDeAplicacion, 'animalId' | 'jornadaId'> & {
  loteId: string;
  cabezas: number;
};

/** Un animal o un lote que sigue en retiro, con lo que más dura de cada clase entre lo vigente. */
export interface AnimalEnRetiroDto {
  animalId: string | null;
  arete: string | null;
  loteId?: string;
  loteCodigo?: string;
  cabezas?: number;
  localidadId: string;
  retiroDeLecheHasta: string | null;
  retiroDeCarneHasta: string | null;
  /** Solo los lotes de aves. */
  retiroDeHuevosHasta?: string | null;
}

/** La sanidad de un animal: sus aplicaciones, de la más reciente a la más antigua, y hasta cuándo sigue en retiro. */
export interface SanidadDelAnimalDto {
  aplicaciones: AplicacionDto[];
  retiroDeLecheHasta: string | null;
  retiroDeCarneHasta: string | null;
  enRetiroDeLeche: boolean;
  enRetiroDeCarne: boolean;
}
