import type { EtiquetasDeConfiguracion } from '../core/modulos-sistema/etiquetas-de-configuracion.js';

/** Cómo se lee en pantalla cada opción de las variables de opciones fijas. */
export const ETIQUETAS_DE_ACTIVOS_FIJOS: EtiquetasDeConfiguracion = {
  'activos-fijos.depreciacion.primer_mes': {
    mes_de_inicio: 'El mes en que se pone en uso',
    mes_siguiente: 'El mes siguiente',
  },
  'activos-fijos.bandeja.causa_al_descartar_compra_anterior': {
    saldos_iniciales: 'Ya está en los saldos iniciales',
    gasto: 'Es un gasto',
    ninguna: 'Obligar a elegir',
  },
  'activos-fijos.costos.procedencia_propuesta': {
    segun_clase: 'Según la clase de costo',
    ninguna: 'Obligar a elegir',
  },
};
