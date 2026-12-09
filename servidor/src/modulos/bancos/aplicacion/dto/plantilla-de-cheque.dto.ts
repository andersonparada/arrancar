import type { ClaveDePlantilla } from '../../dominio/formatos-de-cheque/clave-de-plantilla.js';
import type { FormatoDeCheque } from '../../dominio/formatos-de-cheque/tipos.js';
import type { AccionDeVersion } from '../../dominio/formatos-de-cheque/version-de-plantilla.js';

/** Cuántos formatos, chequeras y cuentas usan una versión: solo conteos, nunca nombres de cuentas (P-13.6). */
export interface UsoDeVersionDto {
  cuentas: number;
  formatos: number;
  chequeras: number;
  formatosProbados: number;
  chequerasProbadas: number;
}

/** Una versión sin su formato, para listas de soporte. */
export interface ResumenDeVersionDto {
  clave: ClaveDePlantilla;
  numero: number;
  accion: AccionDeVersion;
  nombre: string;
  descripcion: string;
  huella: string;
  activa: boolean;
  motivo: string | null;
  creadaEn: string;
  /** Quién la publicó; solo lo ve soporte. */
  creadaPor: string | null;
}

/** Una versión con su formato completo, para soporte. */
export interface VersionDePlantillaDto extends ResumenDeVersionDto {
  formato: FormatoDeCheque;
}

/** Una base de la instalación con su versión vigente y cuánto se usa (solo soporte). */
export interface PlantillaDeSoporteDto {
  clave: ClaveDePlantilla;
  ultima: ResumenDeVersionDto;
  uso: UsoDeVersionDto;
}

export type ResumenDeVersionConUsoDto = ResumenDeVersionDto & { uso: UsoDeVersionDto };
export type VersionDePlantillaConUsoDto = VersionDePlantillaDto & { uso: UsoDeVersionDto };

/** Lo que ve la cuenta: la última versión activa de cada base, sin autor ni uso (S-10). */
export interface PlantillaParaLaCuentaDto {
  clave: ClaveDePlantilla;
  version: number;
  nombre: string;
  descripcion: string;
  formato: FormatoDeCheque;
  huella: string;
  /** El mensaje de soporte de esa versión (lo leen todas las cuentas). */
  motivo: string | null;
}
