import type { AvisoDeEmpresa } from '../../dominio/avisos-patronales.js';
import type { DatosPatronales } from '../../dominio/datos-patronales.js';

/** Los datos patronales de la empresa y los avisos que traen; `registrados` es falso mientras no se guarden por primera vez. */
export interface DatosPatronalesDto extends DatosPatronales {
  registrados: boolean;
  avisos: AvisoDeEmpresa[];
}

/** Lo que se recibe al guardar los datos patronales, ya validado en su forma. */
export type SolicitudDeDatosPatronales = DatosPatronales;
