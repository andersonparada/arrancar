import type { EdicionNiif, Marco } from '../../dominio/marcos/marco.js';

/** Lo que el usuario elige para un ejercicio; la edición es opcional con NIIF Pymes y no va con la base fiscal. */
export interface SolicitudDeMarco {
  marco: Marco;
  edicion?: EdicionNiif | null;
}

export interface MarcoDto {
  desdeEjercicio: number;
  marco: Marco;
  edicion: EdicionNiif | null;
  /** La leyenda que llevan los estados financieros. */
  rotulo: string;
}

export interface MarcosDto {
  marcos: MarcoDto[];
  /** El marco que rige sin fila (variable de instalación). */
  marcoPorOmision: Marco;
}
