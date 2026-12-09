import type { RepositorioDeDatosPatronales } from '../aplicacion/puertos/repositorio-de-datos-patronales.js';
import type { DatosPatronales } from '../dominio/datos-patronales.js';

/** Guarda los datos patronales de una empresa en memoria. */
export class DatosPatronalesEnMemoria implements RepositorioDeDatosPatronales {
  guardados: DatosPatronales | null = null;

  async obtener(): Promise<DatosPatronales | null> {
    return this.guardados;
  }

  async guardar(_empresaId: string, datos: DatosPatronales): Promise<void> {
    this.guardados = datos;
  }
}
