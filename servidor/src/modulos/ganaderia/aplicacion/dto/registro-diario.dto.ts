import type { Postura } from '../../dominio/postura.js';
import type { CapturaDelDia } from '../../dominio/registro-diario.js';
import type { CausaDeBaja, EstadoDeRegistro } from '../../dominio/tipos-de-salida.js';

/** Una recogida anotada, con las muertes y descartes que se anotaron junto con ella (viven en el libro del lote). */
export interface RegistroDiarioDto extends CapturaDelDia {
  id: string;
  loteId: string;
  localidadId: string;
  muertes: number;
  descartes: number;
  estado: EstadoDeRegistro;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
}

export interface SolicitudDeRegistroDiario extends CapturaDelDia {
  muertes: number;
  descartes: number;
  categoria: string | null;
  causa: CausaDeBaja | null;
  detalleDeCausa: string | null;
  claveDeCaptura: string;
  /** El registro que este corrige: se anula y se anota este en la misma operación. */
  corrigeA: string | null;
}

export interface RegistroDiarioAnotadoDto {
  registro: RegistroDiarioDto;
  /** Era el reintento de una captura ya guardada. */
  repetido: boolean;
}

/** Lo anotado de un lote en un día, para la lista de lotes. */
export interface ResumenDelDiaDto {
  loteId: string;
  /** Buenos, sucios y rotos; nulo si ese día no se anotaron huevos. */
  huevos: number | null;
  muertes: number;
  alimentoKg: string | null;
}

export interface FiltroDePostura {
  desde?: string | undefined;
  hasta?: string | undefined;
}

export type PosturaDto = Postura;
