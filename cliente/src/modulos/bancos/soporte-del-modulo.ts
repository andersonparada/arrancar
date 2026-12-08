import type { RouteRecordRaw } from 'vue-router';
import { VENTANAS_BANCOS } from './textos';

/** Solo soporte y sin empresa activa: las bases de cheque son de toda la instalación. */
const DE_SOPORTE = { soloSuperacceso: true, requiereEmpresa: false } as const;

/**
 * Las rutas de Soporte → Plantillas de cheque. Su entrada de menú vive en el grupo Soporte del core, porque soporte no
 * depende de los módulos contratados por una cuenta.
 */
export const RUTAS_DE_SOPORTE: RouteRecordRaw[] = [
  {
    path: '/plataforma/plantillas-de-cheque',
    name: 'plataforma-plantillas-de-cheque',
    component: () => import('./paginas/PlantillasDeChequeSoporte.vue'),
    meta: { ...DE_SOPORTE, titulo: VENTANAS_BANCOS.plantillasDeCheque.titulo },
  },
  {
    path: '/plataforma/plantillas-de-cheque/:clave',
    name: 'plataforma-plantillas-de-cheque.historia',
    component: () => import('./paginas/HistoriaDePlantillaDeCheque.vue'),
    props: true,
    meta: { ...DE_SOPORTE, titulo: VENTANAS_BANCOS.plantillasDeCheque.titulo },
  },
  {
    path: '/plataforma/plantillas-de-cheque/:clave/versiones/:numero/prueba',
    name: 'plataforma-plantillas-de-cheque.prueba',
    component: () => import('./paginas/PruebaDeVersionDePlantilla.vue'),
    props: true,
    meta: { ...DE_SOPORTE, titulo: 'Hoja de prueba de una versión' },
  },
];
