import type { ArchivosDeSoporte, RepositorioDeSoporteYFactura } from '../../puertos/soporte-y-factura.js';
import type { DependenciasDeAjustes } from '../ajustes/dependencias-de-ajustes.js';

/** Los ajustes más lo del soporte y la factura de sus faltantes (INV-SF). */
export interface DependenciasDeSoporteYFactura extends DependenciasDeAjustes {
  soporteYFactura: RepositorioDeSoporteYFactura;
  archivos: ArchivosDeSoporte;
}
