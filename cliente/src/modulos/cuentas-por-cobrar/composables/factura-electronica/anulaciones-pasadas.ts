/** Lo que responde el servidor: a quien no tiene acceso total le llega cero. */
export interface AnulacionesPasadas {
  cuantas: number;
  ultimaEn: string | null;
}

export const RUTA_DEL_REPORTE_DE_FACTURAS = '/cuentas-por-cobrar/reportes-de-ventas/facturas-electronicas';

/** Lo visto se recuerda por empresa y usuario en este aparato; el reporte no cambia. */
export const claveDeLoVisto = (empresaId: string, usuarioId: string): string =>
  `arrancar.anulaciones-vistas.${empresaId}.${usuarioId}`;

/** Si hay algo que decir: una anulación más reciente que la última que se dio por vista. */
export const hayAnulacionesSinVer = (respuesta: AnulacionesPasadas | null, vistaHasta: string | null): boolean =>
  !!respuesta?.ultimaEn && (!vistaHasta || Date.parse(respuesta.ultimaEn) > Date.parse(vistaHasta));

export const fraseDeAnulacionesPasadas = ({ cuantas }: AnulacionesPasadas): string =>
  cuantas === 1
    ? 'En los últimos 7 días se anuló una venta de un día anterior.'
    : `En los últimos 7 días se anularon ${cuantas} ventas de días anteriores.`;
