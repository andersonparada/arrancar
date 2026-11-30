import { ClipboardList } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { VENTANAS_INVENTARIOS } from './textos';

const meta = { permiso: 'inventarios.conteos.ver', titulo: VENTANAS_INVENTARIOS.conteos.titulo };

/** Las pantallas del inventario físico: la lista, el conteo (para el teléfono) y el acta imprimible. */
export const rutasDeConteos: DefinicionModuloCliente['rutas'] = [
  {
    path: '/inventarios/conteos',
    name: 'inventarios.conteos',
    component: () => import('./paginas/ListaDeConteos.vue'),
    meta,
  },
  {
    path: '/inventarios/conteos/:conteoId',
    name: 'inventarios.conteos.conteo',
    component: () => import('./paginas/PantallaDeConteo.vue'),
    props: true,
    meta,
  },
  {
    path: '/inventarios/conteos/:conteoId/acta',
    name: 'inventarios.conteos.acta',
    component: () => import('./paginas/ActaDeConteo.vue'),
    props: true,
    meta,
  },
];

export const entradaDeMenuDeConteos = {
  titulo: VENTANAS_INVENTARIOS.conteos.titulo,
  ruta: '/inventarios/conteos',
  icono: ClipboardList,
  seccion: 'operacion' as const,
  permiso: 'inventarios.conteos.ver',
};
