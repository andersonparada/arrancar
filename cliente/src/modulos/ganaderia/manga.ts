import { conEspeciesQue } from './disponibilidad-por-especie';
import { ListChecks, Scale } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_GANADERIA } from './textos';

/**
 * Rutas de la Manga (pesaje, servicios, palpación, aretear y destete; la sanidad tiene su propia Manga) y de Pendientes.
 * Para abrir una manga siempre hace falta «Crear jornadas»; cada actividad pide además su permiso.
 */
export const RUTAS_DE_MANGA: RouteRecordRaw[] = [
  {
    path: '/ganaderia/manga',
    name: 'ganaderia.manga',
    component: () => import('./paginas/MangaDeCaptura.vue'),
    meta: { permiso: 'ganaderia.jornadas.crear', titulo: VENTANAS_GANADERIA.manga.titulo },
  },
  {
    path: '/ganaderia/pendientes',
    name: 'ganaderia.pendientes',
    component: () => import('./paginas/PendientesDelHato.vue'),
    meta: { permiso: 'ganaderia.animales.ver', titulo: VENTANAS_GANADERIA.pendientes.titulo },
  },
];

/** La Manga y Pendientes están en Operación: se usan a diario y no llevan Excel. */
export const ENTRADAS_DE_MANGA: EntradaMenu[] = [
  {
    titulo: VENTANAS_GANADERIA.manga.titulo,
    ruta: '/ganaderia/manga',
    disponible: conEspeciesQue('porAnimal'),
    icono: Scale,
    seccion: 'operacion',
    permiso: 'ganaderia.jornadas.crear',
  },
  {
    titulo: VENTANAS_GANADERIA.pendientes.titulo,
    ruta: '/ganaderia/pendientes',
    disponible: conEspeciesQue('porAnimal'),
    icono: ListChecks,
    seccion: 'operacion',
    permiso: 'ganaderia.animales.ver',
  },
];
