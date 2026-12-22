import type { EtiquetasDeConfiguracion } from '../core/modulos-sistema/etiquetas-de-configuracion.js';

/** Cómo se lee en pantalla cada opción de las variables de opciones fijas. */
export const ETIQUETAS_DE_LIBRO_DE_VENTAS: EtiquetasDeConfiguracion = {
  'libro-de-ventas.destino.consumidor_final': {
    sin_cartera: 'No es cartera',
    cuentas_por_cobrar: 'Se controla en Cuentas por cobrar',
  },
  'libro-de-ventas.anticipos.tratamiento': { aviso: 'Solo avisar', factura_obligatoria: 'Exigir la factura' },
};
