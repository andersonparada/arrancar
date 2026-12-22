import type { SolicitudDeSuperficie } from './ciclo.dto.js';

/** Una parcela de una plantación tal como la ve el usuario; la superficie va en m² con dos decimales. */
export interface ParcelaDePlantacionDto {
  parcelaId: string;
  parcelaCodigo: string;
  parcelaNombre: string;
  superficieM2: string;
}

/** Plantación tal como la ve el usuario en pantalla. */
export interface PlantacionDto {
  id: string;
  codigo: string;
  localidadId: string;
  localidadNombre: string;
  cultivoId: string;
  cultivoNombre: string;
  variedadId: string | null;
  variedadNombre: string | null;
  fechaDeSiembra: string;
  plantas: number | null;
  distanciamiento: string | null;
  estado: 'en_formacion' | 'en_produccion' | 'retirada' | 'perdida';
  fechaDeInicioDeProduccion: string | null;
  activoFijoId: string | null;
  fechaDeRetiro: string | null;
  causaDeRetiro: string | null;
  observaciones: string | null;
  parcelas: ParcelaDePlantacionDto[];
  /** El ciclo de formación que se abrió con la plantación, si lo hay. */
  cicloDeFormacionId: string | null;
}

/** Lo que se recibe para registrar una plantación, ya validado en su forma. */
export interface SolicitudDePlantacion {
  codigo: string;
  localidadId: string;
  cultivoId: string;
  variedadId: string | null;
  fechaDeSiembra: string;
  plantas: number | null;
  distanciamiento: string | null;
  observaciones: string | null;
  /** El nombre del ciclo de formación; si falta, «Formación <código>». */
  nombreDelCicloDeFormacion: string | null;
  parcelas: SolicitudDeSuperficie[];
}

/** Lo que se recibe para cambiar una plantación: solo los datos descriptivos. */
export type SolicitudDeEdicionDePlantacion = Pick<
  SolicitudDePlantacion,
  'variedadId' | 'plantas' | 'distanciamiento' | 'observaciones'
>;

/** Una fila del Excel de plantaciones: la plantación con una de sus parcelas. */
export interface FilaDePlantacionDto extends Omit<SolicitudDePlantacion, 'parcelas' | 'nombreDelCicloDeFormacion'> {
  id: string;
  localidadNombre: string;
  cultivoNombre: string;
  variedadNombre: string | null;
  parcelaId: string;
  parcelaCodigo: string;
  cantidad: string;
  unidad: SolicitudDeSuperficie['unidad'];
  varasPorLadoDeCuerda: number | null;
}

/** Los filtros de la lista de plantaciones. */
export interface FiltrosDePlantaciones {
  localidadId?: string;
  cultivoId?: string;
  estado?: PlantacionDto['estado'];
}

/** Lo que trae una fila del Excel de plantaciones: los datos de la plantación con una de sus parcelas. */
export type SolicitudDeFilaDePlantacion = Omit<SolicitudDePlantacion, 'parcelas'> & SolicitudDeSuperficie;

/** Una recomendación del paso a producción que no lo impide. */
export interface AvisoDeProduccion {
  codigo: 'meses_de_formacion_distintos';
  mensaje: string;
}

/** Lo que se pide para pasar a producción: la fecha en que la plantación puede dar producción comercial (hoy por omisión). */
export interface SolicitudDeInicioDeProduccion {
  fecha?: string | undefined;
}

/** Lo que se pide para ligar una plantación con el activo que ya existía en Activos fijos al empezar (carga inicial). */
export interface SolicitudDeActivoExistente {
  activoFijoId: string;
  /** Desde cuándo produce: anterior a la fecha de inicio de la empresa. */
  fechaDeInicioDeProduccion: string;
}

/** Lo que se pide para retirar una plantación: la causa (renovación, zoca, plaga…) y la fecha (hoy por omisión). */
export interface SolicitudDeRetiro {
  causa: string;
  fecha?: string | undefined;
}

/** Lo que responde pasar a producción. */
export interface ResultadoDeInicioDeProduccionDto {
  plantacion: PlantacionDto;
  avisos: AvisoDeProduccion[];
}
