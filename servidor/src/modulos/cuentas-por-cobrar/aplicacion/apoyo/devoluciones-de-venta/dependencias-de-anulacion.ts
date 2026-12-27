import type { RepositorioDeAnulacionDeDevolucion } from '../../puertos/puertos-de-anulacion-de-devolucion.js';
import type { RepositorioDeDevoluciones } from '../../puertos/puertos-de-devoluciones.js';
import type { RepositorioDeDocumentos, MovimientosDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { OrdenesDeFactura } from '../../puertos/puertos-de-facturas.js';
import type { DependenciasDeDevolverVenta } from './dependencias.js';

export type DependenciasDeAnularDevolucion = DependenciasDeDevolverVenta & {
  anulaciones: RepositorioDeAnulacionDeDevolucion;
  facturas: OrdenesDeFactura;
  devoluciones: Pick<RepositorioDeDevoluciones, 'agregar' | 'anular' | 'bloquear'>;
  documentos: DependenciasDeDevolverVenta['documentos'] & Pick<RepositorioDeDocumentos, 'anular'>;
  movimientosDeDocumentos: Pick<MovimientosDeDocumentos, 'soltarAplicacionesDelAbono'>;
};
