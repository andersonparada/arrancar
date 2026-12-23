import type { EtiquetasDeConfiguracion } from '../core/modulos-sistema/etiquetas-de-configuracion.js';

/** Cómo se lee en pantalla cada opción de las variables de opciones fijas. */
export const ETIQUETAS_DE_PARCELAS: EtiquetasDeConfiguracion = {
  'parcelas.contratos.pedir_articulo': {
    opcional: 'Se puede elegir',
    obligatorio: 'Se exige',
    no_pedir: 'No se pide',
  },
  'parcelas.unidades.unidad_para_mostrar': {
    manzana: 'Manzanas',
    hectarea: 'Hectáreas',
    cuerda: 'Cuerdas',
    m2: 'Metros cuadrados',
  },
};
