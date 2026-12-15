import { ClipboardCheck } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_GANADERIA } from './textos';

const texto = (valor: unknown): string => (typeof valor === 'string' ? valor : '');

/** Conteo físico (GAN-12c): lista, ficha con lo contado y la Manga de conteo por arete. */
export const RUTAS_DE_CONTEOS: RouteRecordRaw[] = [
  {
    path: '/ganaderia/conteos',
    name: 'ganaderia.conteos',
    component: () => import('./paginas/ListaDeConteos.vue'),
    meta: { permiso: 'ganaderia.conteos.ver', titulo: VENTANAS_GANADERIA.conteos.titulo },
  },
  {
    path: '/ganaderia/conteos/:conteoId',
    name: 'ganaderia.conteos.ficha',
    component: () => import('./paginas/FichaDeConteo.vue'),
    props: (ruta) => ({ conteoId: texto(ruta.params.conteoId) }),
    meta: { permiso: 'ganaderia.conteos.ver', titulo: VENTANAS_GANADERIA.conteos.ficha },
  },
  {
    path: '/ganaderia/conteos/:conteoId/manga',
    name: 'ganaderia.conteos.manga',
    component: () => import('./paginas/MangaDeConteo.vue'),
    props: (ruta) => ({ conteoId: texto(ruta.params.conteoId) }),
    meta: { permiso: 'ganaderia.conteos.crear', titulo: VENTANAS_GANADERIA.mangaDeConteo.titulo },
  },
];

/** Operación: se hace en fechas de cierre o de auditoría y no lleva Excel. */
export const ENTRADAS_DE_CONTEOS: EntradaMenu[] = [
  {
    titulo: VENTANAS_GANADERIA.conteos.titulo,
    ruta: '/ganaderia/conteos',
    icono: ClipboardCheck,
    seccion: 'operacion',
    permiso: 'ganaderia.conteos.ver',
  },
];
