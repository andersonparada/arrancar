import type { EtiquetasDeConfiguracion } from '../core/modulos-sistema/etiquetas-de-configuracion.js';

/** Cómo se lee en pantalla cada opción de las variables de opciones fijas. */
export const ETIQUETAS_DE_CONTABILIDAD: EtiquetasDeConfiguracion = {
  'contabilidad.marco_por_omision': { niif_pymes: 'NIIF para las PYMES', base_fiscal: 'Base fiscal' },
  'contabilidad.bancos.comisiones_con_factura': {
    por_libro_de_compras: 'Por el Libro de compras',
    por_bancos: 'Por Bancos, sin crédito fiscal',
  },
  'contabilidad.inventarios.ajuste_de_lo_salido': {
    segun_destino: 'Según el destino de cada salida',
    costo_de_ventas: 'Todo a costo de ventas',
  },
  'contabilidad.inventarios.ajuste_de_lo_producido': {
    variacion: 'A la variación de quien lo produjo',
    cuenta_del_destino: 'A la cuenta con que el otro módulo lo sacó',
  },
};
