import type { MotivoDeCategoria } from '../../dominio/historial-de-categorias.js';
import type { MotivoDePropiedad, Propiedad } from '../../dominio/propiedad.js';

/** Una categoría con su propósito y el período en que rigió (`hasta` nulo: es la vigente). */
export interface CategoriaDelAnimalDto {
  id: string;
  desde: string;
  hasta: string | null;
  categoria: string;
  proposito: string;
  motivo: MotivoDeCategoria;
}

/** Dónde estuvo el animal entre dos fechas. */
export interface UbicacionDelAnimalDto {
  id: string;
  desde: string;
  hasta: string | null;
  localidadId: string;
  localidadNombre: string;
  parcelaId: string | null;
  parcelaNombre: string | null;
  /** El traslado que la causó; nulo en el alta. */
  trasladoId: string | null;
}

/** De quién fue el animal entre dos fechas. */
export interface PropiedadDelAnimalDto {
  id: string;
  desde: string;
  hasta: string | null;
  propiedad: Propiedad;
  propietarioId: string | null;
  propietario: string | null;
  porcentajePropio: string | null;
  motivo: MotivoDePropiedad;
}

/** Un fierro que lleva el animal desde una fecha: propio (del catálogo) o ajeno (texto). */
export interface FierroDelAnimalDto {
  id: string;
  fecha: string;
  fierroId: string | null;
  fierroNombre: string | null;
  fierroAjeno: string | null;
}

export const CAMPOS_DE_IDENTIFICACION = ['arete', 'diio'] as const;
export type CampoDeIdentificacion = (typeof CAMPOS_DE_IDENTIFICACION)[number];

export const MOTIVOS_DE_CAMBIO_DE_IDENTIFICACION = ['perdida', 'ilegible', 'correccion', 'oficial', 'otro'] as const;
export type MotivoDeCambioDeIdentificacion = (typeof MOTIVOS_DE_CAMBIO_DE_IDENTIFICACION)[number];

/** Un arete o DIIO que se reemplazó (trazabilidad, además de la auditoría). */
export interface CambioDeIdentificacionDto {
  id: string;
  fecha: string;
  campo: CampoDeIdentificacion;
  anterior: string | null;
  nuevo: string | null;
  motivo: MotivoDeCambioDeIdentificacion;
}
