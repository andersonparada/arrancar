import { conEspeciesQue } from './disponibilidad-por-especie';
import { Beef, Beef as IconoDeAnimales, ClipboardList, Dna, Fence, Stamp, Syringe, Warehouse } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { CONFIGURACION_DE_GANADERIA } from './configuracion-del-modulo';
import { ENTRADAS_DE_MANGA, RUTAS_DE_MANGA } from './manga';
import { ENTRADAS_DE_SANIDAD, RUTAS_DE_SANIDAD } from './sanidad';
import { ENTRADAS_DE_LECHE, RUTAS_DE_LECHE } from './leche';
import { ENTRADAS_DE_CIERRE, RUTAS_DE_CIERRE } from './cierre';
import { ENTRADAS_DE_CONTEOS, RUTAS_DE_CONTEOS } from './conteos';
import { ENTRADAS_DE_SALIDAS, RUTAS_DE_SALIDAS } from './salidas';
import { ENTRADAS_DE_SUMINISTROS, RUTAS_DE_SUMINISTROS } from './suministros';
import { ENTRADAS_DE_LOTES_Y_TRASLADOS, RUTAS_DE_LOTES_Y_TRASLADOS } from './lotes-y-traslados';
import { ENTRADAS_DE_REPORTES, RUTAS_DE_REPORTES } from './reportes';
import { NOMBRE_GANADERIA, VENTANAS_GANADERIA } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Ganadería. Un grupo sin opciones no se muestra. */
export const moduloGanaderia: DefinicionModuloCliente = {
  clave: 'ganaderia',
  ...CONFIGURACION_DE_GANADERIA,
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
    {
      path: '/ganaderia/hato',
      name: 'ganaderia.hato',
      component: () => import('./paginas/ListaDeAnimales.vue'),
      props: { modo: 'hato' },
      meta: { permiso: 'ganaderia.animales.ver', titulo: VENTANAS_GANADERIA.hato.titulo },
    },
    {
      path: '/ganaderia/animales',
      name: 'ganaderia.animales',
      component: () => import('./paginas/ListaDeAnimales.vue'),
      props: { modo: 'administracion' },
      meta: { permiso: 'ganaderia.animales.ver', titulo: VENTANAS_GANADERIA.animales.titulo },
    },
    {
      path: '/ganaderia/animales/nuevo',
      name: 'ganaderia.animales.nuevo',
      component: () => import('./paginas/FormularioDeAnimal.vue'),
      meta: { permiso: 'ganaderia.animales.crear', titulo: VENTANAS_GANADERIA.animales.nuevo },
    },
    {
      path: '/ganaderia/animales/:animalId',
      name: 'ganaderia.animales.ficha',
      component: () => import('./paginas/FichaDeAnimal.vue'),
      props: (ruta) => ({ animalId: ruta.params.animalId }),
      meta: { permiso: 'ganaderia.animales.ver', titulo: VENTANAS_GANADERIA.animales.ficha },
    },
    {
      path: '/ganaderia/animales/:animalId/editar',
      name: 'ganaderia.animales.editar',
      component: () => import('./paginas/FormularioDeAnimal.vue'),
      props: (ruta) => ({ animalId: ruta.params.animalId }),
      meta: { permiso: 'ganaderia.animales.editar', titulo: VENTANAS_GANADERIA.animales.editar },
    },
    ...RUTAS_DE_LOTES_Y_TRASLADOS,
    ...RUTAS_DE_MANGA,
    ...RUTAS_DE_SANIDAD,
    ...RUTAS_DE_LECHE,
    ...RUTAS_DE_SUMINISTROS,
    ...RUTAS_DE_SALIDAS,
    ...RUTAS_DE_CONTEOS,
    ...RUTAS_DE_CIERRE,
    ...RUTAS_DE_REPORTES,
    {
      path: '/ganaderia/instalaciones',
      name: 'ganaderia.instalaciones',
      component: () => import('./paginas/ListaDeInstalaciones.vue'),
      meta: { permiso: 'ganaderia.instalaciones.ver', titulo: VENTANAS_GANADERIA.instalaciones.titulo },
    },
    // generador: rutas
  ],
  menu: [
    {
      clave: 'ganaderia',
      ordenEnInicio: 250,
      titulo: NOMBRE_GANADERIA,
      icono: Beef,
      entradas: [
        {
          titulo: VENTANAS_GANADERIA.fierros.titulo,
          ruta: '/ganaderia/fierros',
          disponible: conEspeciesQue('porAnimal'),
          icono: Stamp,
          seccion: 'administracion',
          permiso: 'ganaderia.fierros.ver',
        },
        {
          titulo: VENTANAS_GANADERIA.razas.titulo,
          ruta: '/ganaderia/razas',
          disponible: conEspeciesQue('porAnimal'),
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
        {
          titulo: VENTANAS_GANADERIA.hato.titulo,
          ruta: '/ganaderia/hato',
          disponible: conEspeciesQue('porAnimal'),
          destacada: 1,
          icono: ClipboardList,
          seccion: 'operacion',
          permiso: 'ganaderia.animales.ver',
        },
        {
          titulo: VENTANAS_GANADERIA.animales.titulo,
          ruta: '/ganaderia/animales',
          disponible: conEspeciesQue('porAnimal'),
          icono: IconoDeAnimales,
          seccion: 'administracion',
          permiso: 'ganaderia.animales.ver',
        },
        ...ENTRADAS_DE_LOTES_Y_TRASLADOS,
        ...ENTRADAS_DE_MANGA,
        ...ENTRADAS_DE_SANIDAD,
        ...ENTRADAS_DE_LECHE,
        ...ENTRADAS_DE_SUMINISTROS,
        ...ENTRADAS_DE_SALIDAS,
        ...ENTRADAS_DE_CONTEOS,
        ...ENTRADAS_DE_CIERRE,
        ...ENTRADAS_DE_REPORTES,
        {
          titulo: VENTANAS_GANADERIA.instalaciones.titulo,
          ruta: '/ganaderia/instalaciones',
          icono: Fence,
          seccion: 'administracion',
          permiso: 'ganaderia.instalaciones.ver',
        },
        // generador: menu
      ],
    },
  ],
};
