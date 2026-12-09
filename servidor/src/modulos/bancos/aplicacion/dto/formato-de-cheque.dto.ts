import type { ClaveDePlantilla } from '../../dominio/formatos-de-cheque/clave-de-plantilla.js';
import type { FormatoDeCheque } from '../../dominio/formatos-de-cheque/tipos.js';

/** Un formato de la cuenta tal como está guardado: con su versión de la base y la prueba que se le hizo. */
export interface FormatoDeChequeGuardadoDto {
  id: string;
  nombre: string;
  base: ClaveDePlantilla;
  /** La versión de la base en que se fijó el formato. */
  versionDeBase: number;
  /** Solo lo que difiere de la base. */
  ajustes: Record<string, unknown>;
  /** Huella del formato resuelto (base + cuenta) cuando se confirmó la prueba. */
  huellaProbada: string | null;
  probadoPor: string | null;
  probadoEn: string | null;
  activo: boolean;
  /** Chequeras de la empresa activa que lo usan (las de otras empresas de la cuenta las frena la base al eliminar). */
  chequerasQueLoUsan: number;
}

/** Hay una versión más nueva de la base que la que el formato tiene fijada. */
export interface VersionNuevaDeBaseDto {
  version: number;
  /** Lo que soporte escribió al publicarla (lo leen todas las cuentas). */
  motivo: string | null;
}

/** Un formato de impresión de cheques de la cuenta, como lo ve la pantalla. */
export interface FormatoDeChequeDto extends Omit<
  FormatoDeChequeGuardadoDto,
  'huellaProbada' | 'probadoPor' | 'probadoEn'
> {
  /** Si su huella actual es la que se probó; cualquier cambio de la base adoptada o de los ajustes lo deja sin probar. */
  probado: boolean;
  /** Cuándo se confirmó «la prueba quedó alineada»; `null` si nunca o si el formato cambió después. */
  probadoEn: string | null;
  /** La última versión activa de su base, si es otra y trae otros datos; el formato no se mueve solo. */
  versionNueva: VersionNuevaDeBaseDto | null;
}

/** El formato con todas sus medidas resueltas (base + ajustes); `resuelto` es `null` si está dañado. */
export interface FormatoDeChequeDetalleDto extends FormatoDeChequeDto {
  resuelto: FormatoDeCheque | null;
  danado: boolean;
}

/** Lo que se recibe para crear o cambiar un formato, ya validado en su forma. */
export type SolicitudDeFormatoDeCheque = Pick<FormatoDeChequeDto, 'nombre' | 'base' | 'ajustes'>;
