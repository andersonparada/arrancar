import { CalendarRange, FlaskConical, Hammer, HardHat, ListTree, Split, Sprout, Trees } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { ENTRADAS_DE_CAMPO, RUTAS_DE_CAMPO } from './modulo-de-campo';
import { ENTRADAS_DE_COSECHA, RUTAS_DE_COSECHA } from './modulo-de-cosecha';
import { ENTRADAS_DE_REPORTES, RUTAS_DE_REPORTES } from './modulo-de-reportes';
import { NOMBRE_CULTIVOS, VENTANAS_CULTIVOS } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Cultivos. Un grupo sin opciones no se muestra. */
export const moduloCultivos: DefinicionModuloCliente = {
  clave: 'cultivos',
  editoresDeConfiguracion: {
    'cultivos.cosechas.subproducto_tras_cierre': () =>
      import('./componentes/configuracion/CampoDeSubproductoTrasCierre.vue'),
    'cultivos.cosechas.cuenta_otros_ingresos_subproductos': () =>
      import('./componentes/configuracion/CampoDeCuentaDeOtrosIngresos.vue'),
  },
  rutas: [
    {
      path: '/cultivos/cultivos',
      name: 'cultivos.cultivos',
      component: () => import('./paginas/ListaDeCultivos.vue'),
      meta: { permiso: 'cultivos.cultivos.ver', titulo: VENTANAS_CULTIVOS.cultivos.titulo },
    },
    {
      path: '/cultivos/cultivos/:cultivoId',
      name: 'cultivos.cultivos.ficha',
      component: () => import('./paginas/FichaDeCultivo.vue'),
      props: true,
      meta: { permiso: 'cultivos.cultivos.ver', titulo: VENTANAS_CULTIVOS.cultivos.titulo },
    },
    {
      path: '/cultivos/destinos',
      name: 'cultivos.destinos',
      component: () => import('./paginas/ListaDeDestinos.vue'),
      meta: { permiso: 'cultivos.cultivos.ver', titulo: VENTANAS_CULTIVOS.destinos.titulo },
    },
    {
      path: '/cultivos/rubros',
      name: 'cultivos.rubros',
      component: () => import('./paginas/ListaDeRubros.vue'),
      meta: { permiso: 'cultivos.rubros.ver', titulo: VENTANAS_CULTIVOS.rubros.titulo },
    },
    {
      path: '/cultivos/tipos-de-labor',
      name: 'cultivos.tipos-de-labor',
      component: () => import('./paginas/ListaDeTiposDeLabor.vue'),
      meta: { permiso: 'cultivos.tipos-de-labor.ver', titulo: VENTANAS_CULTIVOS.tiposDeLabor.titulo },
    },
    {
      path: '/cultivos/jornaleros',
      name: 'cultivos.jornaleros',
      component: () => import('./paginas/ListaDeJornaleros.vue'),
      meta: { permiso: 'cultivos.jornaleros.ver', titulo: VENTANAS_CULTIVOS.jornaleros.titulo },
    },
    {
      path: '/cultivos/datos-de-insumos',
      name: 'cultivos.datos-de-insumos',
      component: () => import('./paginas/ListaDeDatosDeInsumos.vue'),
      meta: { permiso: 'cultivos.datos-de-insumos.ver', titulo: VENTANAS_CULTIVOS.datosDeInsumos.titulo },
    },
    {
      path: '/cultivos/plantaciones',
      name: 'cultivos.plantaciones',
      component: () => import('./paginas/ListaDePlantaciones.vue'),
      meta: { permiso: 'cultivos.plantaciones.ver', titulo: VENTANAS_CULTIVOS.plantaciones.titulo },
    },
    {
      path: '/cultivos/plantaciones/nuevo',
      name: 'cultivos.plantaciones.nuevo',
      component: () => import('./paginas/FormularioDePlantacion.vue'),
      meta: { permiso: 'cultivos.plantaciones.crear', titulo: VENTANAS_CULTIVOS.plantaciones.nuevo },
    },
    {
      path: '/cultivos/plantaciones/:plantacionId',
      name: 'cultivos.plantaciones.ficha',
      component: () => import('./paginas/FichaDePlantacion.vue'),
      props: true,
      meta: { permiso: 'cultivos.plantaciones.ver', titulo: VENTANAS_CULTIVOS.plantaciones.titulo },
    },
    {
      path: '/cultivos/plantaciones/:plantacionId/editar',
      name: 'cultivos.plantaciones.editar',
      component: () => import('./paginas/FormularioDePlantacion.vue'),
      props: true,
      meta: { permiso: 'cultivos.plantaciones.editar', titulo: VENTANAS_CULTIVOS.plantaciones.editar },
    },
    {
      path: '/cultivos/ciclos',
      name: 'cultivos.ciclos',
      component: () => import('./paginas/ListaDeCiclos.vue'),
      meta: { permiso: 'cultivos.ciclos.ver', titulo: VENTANAS_CULTIVOS.ciclos.titulo },
    },
    {
      path: '/cultivos/ciclos/nuevo',
      name: 'cultivos.ciclos.nuevo',
      component: () => import('./paginas/FormularioDeCiclo.vue'),
      meta: { permiso: 'cultivos.ciclos.crear', titulo: VENTANAS_CULTIVOS.ciclos.nuevo },
    },
    {
      path: '/cultivos/ciclos/:cicloId',
      name: 'cultivos.ciclos.ficha',
      component: () => import('./paginas/FichaDeCiclo.vue'),
      props: true,
      meta: { permiso: 'cultivos.ciclos.ver', titulo: VENTANAS_CULTIVOS.ciclos.titulo },
    },
    {
      path: '/cultivos/ciclos/:cicloId/editar',
      name: 'cultivos.ciclos.editar',
      component: () => import('./paginas/FormularioDeCiclo.vue'),
      props: true,
      meta: { permiso: 'cultivos.ciclos.editar', titulo: VENTANAS_CULTIVOS.ciclos.editar },
    },
    ...RUTAS_DE_CAMPO,
    ...RUTAS_DE_COSECHA,
    ...RUTAS_DE_REPORTES,
    // generador: rutas
  ],
  menu: [
    {
      clave: 'cultivos',
      titulo: NOMBRE_CULTIVOS,
      icono: Sprout,
      entradas: [
        ...ENTRADAS_DE_CAMPO,
        ...ENTRADAS_DE_COSECHA,
        {
          titulo: VENTANAS_CULTIVOS.cultivos.titulo,
          ruta: '/cultivos/cultivos',
          icono: Sprout,
          seccion: 'administracion',
          permiso: 'cultivos.cultivos.ver',
        },
        {
          titulo: VENTANAS_CULTIVOS.destinos.titulo,
          ruta: '/cultivos/destinos',
          icono: Split,
          seccion: 'administracion',
          permiso: 'cultivos.cultivos.ver',
        },
        {
          titulo: VENTANAS_CULTIVOS.rubros.titulo,
          ruta: '/cultivos/rubros',
          icono: ListTree,
          seccion: 'administracion',
          permiso: 'cultivos.rubros.ver',
        },
        {
          titulo: VENTANAS_CULTIVOS.tiposDeLabor.titulo,
          ruta: '/cultivos/tipos-de-labor',
          icono: Hammer,
          seccion: 'administracion',
          permiso: 'cultivos.tipos-de-labor.ver',
        },
        {
          titulo: VENTANAS_CULTIVOS.jornaleros.titulo,
          ruta: '/cultivos/jornaleros',
          icono: HardHat,
          seccion: 'administracion',
          permiso: 'cultivos.jornaleros.ver',
        },
        {
          titulo: VENTANAS_CULTIVOS.datosDeInsumos.titulo,
          ruta: '/cultivos/datos-de-insumos',
          icono: FlaskConical,
          seccion: 'administracion',
          permiso: 'cultivos.datos-de-insumos.ver',
        },
        {
          titulo: VENTANAS_CULTIVOS.ciclos.titulo,
          ruta: '/cultivos/ciclos',
          icono: CalendarRange,
          seccion: 'administracion',
          permiso: 'cultivos.ciclos.ver',
        },
        {
          titulo: VENTANAS_CULTIVOS.plantaciones.titulo,
          ruta: '/cultivos/plantaciones',
          icono: Trees,
          seccion: 'administracion',
          permiso: 'cultivos.plantaciones.ver',
        },
        ...ENTRADAS_DE_REPORTES,
        // generador: menu
      ],
    },
  ],
};
