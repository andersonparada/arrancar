import type { ProteccionDeLoFacturado } from '../facturas/proteger-lo-facturado.js';
import type { BodegaDeRecepciones } from '../../puertos/bodega.js';
import type { ConsultasDeRecepciones, RepositorioDeRecepciones } from '../../puertos/recepciones.js';
import type { DependenciasDeEnvio } from '../ordenes/dependencias.js';

export const RECURSO_DE_RECEPCIONES = 'compras.recepciones';

export interface DependenciasDeRecepciones extends DependenciasDeEnvio {
  recepciones: RepositorioDeRecepciones;
  consultasDeRecepciones: ConsultasDeRecepciones;
  bodega: BodegaDeRecepciones;
  /** Lo que ya se autorizó o pagó no se deja cambiar por debajo. */
  loFacturado: ProteccionDeLoFacturado;
}
