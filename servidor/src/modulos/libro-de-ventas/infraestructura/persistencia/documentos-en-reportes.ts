import { eq, or } from 'drizzle-orm';
import { documentos } from './documentos.tablas.js';

/**
 * Los documentos que cuentan en el libro, el límite anual y el ISR mensual: los que van en los reportes de la SAT y,
 * en una empresa no afiliada al IVA, también el recibo, que allí es su único comprobante de ingreso (§3.4, V-4).
 * El régimen es el que se copió al documento al registrarlo.
 */
export const documentoCuentaEnReportes = () =>
  or(eq(documentos.muestraEnReportesSat, true), eq(documentos.regimenIvaDeLaEmpresa, 'no_afiliado'));
