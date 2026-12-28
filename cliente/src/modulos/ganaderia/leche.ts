import { conEspeciesQue } from './disponibilidad-por-especie';
import { Milk } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_GANADERIA } from './textos';

/** Ruta de Leche: el ordeño del día (el control por hembra vive en la pestaña Leche de la ficha del animal). */
export const RUTAS_DE_LECHE: RouteRecordRaw[] = [
  {
    path: '/ganaderia/ordeno',
    name: 'ganaderia.ordeno',
    component: () => import('./paginas/OrdenoDelDia.vue'),
    meta: { permiso: 'ganaderia.leche.crear', titulo: VENTANAS_GANADERIA.ordeno.titulo },
  },
];

/** La leche está en Operación: se usa a diario y no lleva Excel. */
export const ENTRADAS_DE_LECHE: EntradaMenu[] = [
  {
    titulo: VENTANAS_GANADERIA.ordeno.titulo,
    ruta: '/ganaderia/ordeno',
    disponible: conEspeciesQue('ordeno'),
    icono: Milk,
    seccion: 'operacion',
    permiso: 'ganaderia.leche.crear',
  },
];
