import type { EtiquetasDeConfiguracion } from '../core/modulos-sistema/etiquetas-de-configuracion.js';

const MESES_DE_APLICACION = { factura: 'El mes de la factura', constancia: 'El mes de la constancia' };

/** Cómo se lee en pantalla cada opción de las variables de opciones fijas. */
export const ETIQUETAS_DE_LIBRO_DE_VENTAS: EtiquetasDeConfiguracion = {
  'libro-de-ventas.destino.consumidor_final': {
    sin_cartera: 'No es cartera',
    cuentas_por_cobrar: 'Se controla en Cuentas por cobrar',
  },
  'libro-de-ventas.anticipos.tratamiento': { aviso: 'Solo avisar', factura_obligatoria: 'Exigir la factura' },
  'libro-de-ventas.retenciones.mes_de_aplicacion_del_iva': MESES_DE_APLICACION,
  'libro-de-ventas.retenciones.mes_de_aplicacion_del_sector_publico': MESES_DE_APLICACION,
};
