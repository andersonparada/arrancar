import { Percent } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { VENTANAS_INVENTARIOS } from './textos';

/** La ruta y la entrada del menú de los porcentajes de merma (se suman a `modulo.ts`). */
export const rutasDeMermas: DefinicionModuloCliente['rutas'] = [
  {
    path: '/inventarios/mermas',
    name: 'inventarios.mermas',
    component: () => import('./paginas/ListaDeMargenesDeMerma.vue'),
    meta: { permiso: 'inventarios.mermas.ver', titulo: VENTANAS_INVENTARIOS.mermas.titulo },
  },
];

export const entradasDeMenuDeMermas = [
  {
    titulo: VENTANAS_INVENTARIOS.mermas.titulo,
    ruta: '/inventarios/mermas',
    icono: Percent,
    seccion: 'operacion' as const,
    permiso: 'inventarios.mermas.ver',
  },
];
