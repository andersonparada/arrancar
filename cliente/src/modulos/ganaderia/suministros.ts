import { Wheat } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_GANADERIA } from './textos';

/** Ruta del alimento que se da a los lotes (GAN-10c). */
export const RUTAS_DE_SUMINISTROS: RouteRecordRaw[] = [
  {
    path: '/ganaderia/alimento',
    name: 'ganaderia.suministros',
    component: () => import('./paginas/ListaDeSuministros.vue'),
    meta: { permiso: 'ganaderia.suministros.ver', titulo: VENTANAS_GANADERIA.suministros.titulo },
  },
];

/** El alimento está en Operación: se anota a diario y no lleva Excel. */
export const ENTRADAS_DE_SUMINISTROS: EntradaMenu[] = [
  {
    titulo: VENTANAS_GANADERIA.suministros.titulo,
    ruta: '/ganaderia/alimento',
    icono: Wheat,
    seccion: 'operacion',
    permiso: 'ganaderia.suministros.ver',
    // El alimento sale de una bodega: sin Inventarios no hay qué dar (lo ya anotado se ve por su ruta).
    requiereModulo: 'inventarios',
  },
];
