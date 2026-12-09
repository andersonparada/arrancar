import { Beef } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_GANADERIA } from './textos';
import { Stamp } from 'lucide-vue-next';
import { VENTANAS_GANADERIA } from './textos';
import { Dna } from 'lucide-vue-next';
import { Syringe } from 'lucide-vue-next';
import { Warehouse } from 'lucide-vue-next';
// generador: importaciones

/** Rutas y menú del módulo Ganadería. Un grupo sin opciones no se muestra. */
export const moduloGanaderia: DefinicionModuloCliente = {
  clave: 'ganaderia',
  rutas: [
    {
      path: '/ganaderia/fierros',
      name: 'ganaderia.fierros',
      component: () => import('./paginas/ListaDeFierros.vue'),
      meta: { permiso: 'ganaderia.fierros.ver', titulo: VENTANAS_GANADERIA.fierros.titulo },
    },
    {
      path: '/ganaderia/razas',
      name: 'ganaderia.razas',
      component: () => import('./paginas/ListaDeRazas.vue'),
      meta: { permiso: 'ganaderia.razas.ver', titulo: VENTANAS_GANADERIA.razas.titulo },
    },
    {
      path: '/ganaderia/productos-sanitarios',
      name: 'ganaderia.productos-sanitarios',
      component: () => import('./paginas/ListaDeProductosSanitarios.vue'),
      meta: { permiso: 'ganaderia.productos-sanitarios.ver', titulo: VENTANAS_GANADERIA.productosSanitarios.titulo },
    },
    {
      path: '/ganaderia/establecimientos',
      name: 'ganaderia.establecimientos',
      component: () => import('./paginas/ListaDeEstablecimientos.vue'),
      meta: { permiso: 'ganaderia.establecimientos.ver', titulo: VENTANAS_GANADERIA.establecimientos.titulo },
    },
    // generador: rutas
  ],
  menu: [
    {
      clave: 'ganaderia',
      titulo: NOMBRE_GANADERIA,
      icono: Beef,
      entradas: [
        {
          titulo: VENTANAS_GANADERIA.fierros.titulo,
          ruta: '/ganaderia/fierros',
          icono: Stamp,
          seccion: 'administracion',
          permiso: 'ganaderia.fierros.ver',
        },
        {
          titulo: VENTANAS_GANADERIA.razas.titulo,
          ruta: '/ganaderia/razas',
          icono: Dna,
          seccion: 'administracion',
          permiso: 'ganaderia.razas.ver',
        },
        {
          titulo: VENTANAS_GANADERIA.productosSanitarios.titulo,
          ruta: '/ganaderia/productos-sanitarios',
          icono: Syringe,
          seccion: 'administracion',
          permiso: 'ganaderia.productos-sanitarios.ver',
        },
        {
          titulo: VENTANAS_GANADERIA.establecimientos.titulo,
          ruta: '/ganaderia/establecimientos',
          icono: Warehouse,
          seccion: 'administracion',
          permiso: 'ganaderia.establecimientos.ver',
        },
        // generador: menu
      ],
    },
  ],
};
