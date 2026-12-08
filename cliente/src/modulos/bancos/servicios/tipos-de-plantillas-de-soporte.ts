import type { FormatoDeCheque } from './tipos-de-formatos-de-cheque';

/**
 * Las bases de cheque de la instalación tal como las ve soporte. La clave es un texto libre (soporte puede crear
 * bases nuevas), no la lista cerrada de las cuatro de fábrica.
 */

/** Cuántos formatos, chequeras y cuentas usan una versión: solo conteos (P-13.6). */
export interface UsoDeVersion {
  cuentas: number;
  formatos: number;
  chequeras: number;
  formatosProbados: number;
  chequerasProbadas: number;
}

export type AccionDeVersion = 'publicar' | 'inactivar' | 'reactivar' | 'de_fabrica';

export interface ResumenDeVersion {
  clave: string;
  numero: number;
  accion: AccionDeVersion;
  nombre: string;
  descripcion: string;
  huella: string;
  activa: boolean;
  motivo: string | null;
  creadaEn: string;
  /** El id del usuario de soporte que la publicó (no hay lectura de nombres de usuario todavía). */
  creadaPor: string | null;
}

export interface VersionDePlantilla extends ResumenDeVersion {
  formato: FormatoDeCheque;
}

export interface PlantillaDeSoporte {
  clave: string;
  ultima: ResumenDeVersion;
  uso: UsoDeVersion;
}

export type ResumenDeVersionConUso = ResumenDeVersion & { uso: UsoDeVersion };
export type VersionDePlantillaConUso = VersionDePlantilla & { uso: UsoDeVersion };

/** Lo que se manda para publicar una versión nueva; `basadaEn` es la última que soporte vio. */
export interface DatosDeVersionNueva {
  basadaEn: number;
  nombre: string;
  descripcion: string;
  formato: Record<string, unknown>;
  motivo: string;
}

/** Una base nueva: parte de otra (`copiaDe`); sus medidas se ajustan después publicando una versión. */
export interface DatosDeBaseNueva {
  clave: string;
  nombre: string;
  descripcion: string;
  copiaDe: string;
}
