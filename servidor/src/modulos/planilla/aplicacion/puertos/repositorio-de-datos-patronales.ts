import type { DatosPatronales } from '../../dominio/datos-patronales.js';

/** Los datos patronales de la empresa del operador (una fila por empresa; la seguridad por empresa limita lo que se ve). */
export interface RepositorioDeDatosPatronales {
  /** `null` mientras la empresa no los haya guardado. */
  obtener(): Promise<DatosPatronales | null>;
  /** Los crea o los reemplaza. */
  guardar(empresaId: string, datos: DatosPatronales): Promise<void>;
}
