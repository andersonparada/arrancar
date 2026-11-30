import { TrendingDown } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { VENTANAS_INVENTARIOS } from './textos';

/** La ruta y la entrada del menú de Deterioro (se suman a `modulo.ts`). */
export const rutasDeDeterioros: DefinicionModuloCliente['rutas'] = [
  {
    path: '/inventarios/deterioros',
    name: 'inventarios.deterioros',
    component: () => import('./paginas/ListaDeDeterioros.vue'),
    meta: { permiso: 'inventarios.deterioros.ver', titulo: VENTANAS_INVENTARIOS.deterioros.titulo },
  },
];

export const entradasDeMenuDeDeterioros = [
  {
    titulo: VENTANAS_INVENTARIOS.deterioros.titulo,
    ruta: '/inventarios/deterioros',
    icono: TrendingDown,
    seccion: 'operacion' as const,
    permiso: 'inventarios.deterioros.ver',
  },
];
