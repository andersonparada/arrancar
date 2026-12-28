import { conEspeciesQue } from './disponibilidad-por-especie';
import { ShieldAlert, Syringe } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_GANADERIA } from './textos';

/** Rutas de Sanidad: la Manga de sanidad (aplicar en serie) y la lista de animales en retiro. */
export const RUTAS_DE_SANIDAD: RouteRecordRaw[] = [
  {
    path: '/ganaderia/manga/sanidad',
    name: 'ganaderia.manga-sanidad',
    component: () => import('./paginas/MangaDeSanidad.vue'),
    meta: { permiso: 'ganaderia.sanidad.crear', titulo: VENTANAS_GANADERIA.mangaDeSanidad.titulo },
  },
  {
    path: '/ganaderia/en-retiro',
    name: 'ganaderia.en-retiro',
    component: () => import('./paginas/EnRetiro.vue'),
    meta: { permiso: 'ganaderia.sanidad.ver', titulo: VENTANAS_GANADERIA.enRetiro.titulo },
  },
];

/** Sanidad está en Operación: se usa a diario y no lleva Excel. */
export const ENTRADAS_DE_SANIDAD: EntradaMenu[] = [
  {
    titulo: VENTANAS_GANADERIA.mangaDeSanidad.titulo,
    ruta: '/ganaderia/manga/sanidad',
    disponible: conEspeciesQue('porAnimal'),
    icono: Syringe,
    seccion: 'operacion',
    permiso: 'ganaderia.sanidad.crear',
  },
  {
    titulo: VENTANAS_GANADERIA.enRetiro.titulo,
    ruta: '/ganaderia/en-retiro',
    icono: ShieldAlert,
    seccion: 'operacion',
    permiso: 'ganaderia.sanidad.ver',
  },
];
