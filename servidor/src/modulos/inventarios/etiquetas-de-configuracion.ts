import type { EtiquetasDeConfiguracion } from '../core/modulos-sistema/etiquetas-de-configuracion.js';

/** Cómo se lee en pantalla cada opción de las variables de opciones fijas. */
export const ETIQUETAS_DE_INVENTARIOS: EtiquetasDeConfiguracion = {
  'inventarios.costeo.metodo_inicial': {
    promedio_ponderado: 'Promedio ponderado',
    peps: 'PEPS (primero en entrar, primero en salir)',
  },
  'inventarios.recepciones.causa_al_descartar_compra_anterior': {
    saldos_iniciales: 'Ya está en los saldos iniciales',
    gasto: 'Es un gasto',
    ninguna: 'Ninguna: obliga a elegir',
  },
  'inventarios.recepciones.causa_del_resto': {
    ninguna: 'Ninguna: obliga a elegir',
    gasto: 'Era un gasto',
    saldos_iniciales: 'Ya está en los saldos iniciales',
    sin_soporte: 'No llegará y no habrá nota',
  },
  'inventarios.ajustes.destino_del_sobrante': {
    otros_ingresos: 'Otros ingresos',
    menor_costo_de_ventas: 'Menor costo de ventas',
  },
};
