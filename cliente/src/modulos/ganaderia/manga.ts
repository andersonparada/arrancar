import { Scale } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_GANADERIA } from './textos';

/** Ruta de la Manga (GAN-5c: pesaje; las demás actividades llegan con sus pasos). */
export const RUTAS_DE_MANGA: RouteRecordRaw[] = [
  {
    path: '/ganaderia/manga',
    name: 'ganaderia.manga',
    component: () => import('./paginas/MangaDePesaje.vue'),
    meta: { permiso: 'ganaderia.pesajes.crear', titulo: VENTANAS_GANADERIA.manga.titulo },
  },
];

/** La Manga está en Operación: se usa a diario y no lleva Excel. */
export const ENTRADAS_DE_MANGA: EntradaMenu[] = [
  {
    titulo: VENTANAS_GANADERIA.manga.titulo,
    ruta: '/ganaderia/manga',
    icono: Scale,
    seccion: 'operacion',
    permiso: 'ganaderia.pesajes.crear',
  },
];
