import type { AutorizacionDelLibroVigente } from './puertos-de-reportes.js';
import type { LineaDeEncabezado } from './reporte.js';

/** La línea del encabezado con el número de autorización del Libro de inventarios y sus folios. */
export const lineaDeAutorizacion = (autorizacion: AutorizacionDelLibroVigente | null): LineaDeEncabezado => ({
  etiqueta: 'Autorización del Libro de inventarios',
  valor: autorizacion
    ? `${autorizacion.numeroDeAutorizacion}, folios ${autorizacion.folioDesde} al ${autorizacion.folioHasta}`
    : 'Sin registrar',
});

/** Sin autorización registrada, el reporte sale sin su número y sus folios: se avisa. */
export const avisosDeAutorizacion = (autorizacion: AutorizacionDelLibroVigente | null): string[] =>
  autorizacion
    ? []
    : ['Registre la autorización del Libro de inventarios para que el reporte lleve su número y sus folios.'];
