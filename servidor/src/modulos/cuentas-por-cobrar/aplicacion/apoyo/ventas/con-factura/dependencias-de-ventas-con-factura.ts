import type { RepositorioDeDocumentos } from '../../../puertos/puertos-de-documentos.js';
import type { CertificacionesDeVentas } from '../../../puertos/puertos-de-certificaciones.js';
import type { ModuloDeFacturas, OrdenesDeFactura } from '../../../puertos/puertos-de-facturas.js';
import type { FormasDeFactura } from '../../../puertos/puertos-de-formas-de-factura.js';
import type { DependenciasDeVentas } from '../dependencias-de-ventas.js';
import type { DependenciasDeLaLigaDesdeLaVenta } from './liga-desde-la-venta.js';

/** Lo que además usa la venta con factura hecha en otro sistema (VCJ-9). */
export type DependenciasDeVentasConFactura = DependenciasDeVentas &
  Pick<DependenciasDeLaLigaDesdeLaVenta, 'buscarPorLigar' | 'prepararLiga' | 'ligas'> & {
    certificaciones: CertificacionesDeVentas;
    formasDeFactura: FormasDeFactura;
    facturas: OrdenesDeFactura;
    moduloDeFacturas: ModuloDeFacturas;
    /** El cargo que la cartera creó al recibir la factura del Libro de ventas. */
    documentosDeCartera: Pick<RepositorioDeDocumentos, 'buscarPorDocumentoDeLibro'>;
  };

export const CORRELATIVO_DE_VENTAS_CON_FACTURA = 'cuentas-por-cobrar.ventas-con-factura';
