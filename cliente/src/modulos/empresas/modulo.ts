import { Building2, Landmark, MapPin, MapPinned, Network } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { PRIMEROS_PASOS_EMPRESAS } from './primeros-pasos';
import { NOMBRE_EMPRESAS, VENTANAS_EMPRESAS } from './textos';
// generador: importaciones

export const moduloEmpresas: DefinicionModuloCliente = {
  clave: 'empresas',
  primerosPasos: PRIMEROS_PASOS_EMPRESAS,
  rutas: [
    {
      path: '/empresas',
      name: 'empresas',
      component: () => import('./paginas/ListaDeEmpresas.vue'),
      meta: { permiso: 'empresas.ver', titulo: VENTANAS_EMPRESAS.empresas.titulo },
    },
    {
      path: '/empresas/:empresaId',
      name: 'empresas.ficha',
      component: () => import('./paginas/FichaDeEmpresa.vue'),
      props: true,
      meta: { permiso: 'empresas.ver', titulo: VENTANAS_EMPRESAS.empresas.titulo },
    },
    {
      path: '/empresas/tipos-de-localidad',
      name: 'empresas.tipos-de-localidad',
      component: () => import('./paginas/ListaDeTiposDeLocalidad.vue'),
      meta: { permiso: 'empresas.tipos-de-localidad.ver', titulo: VENTANAS_EMPRESAS.tiposDeLocalidad.titulo },
    },
    {
      path: '/empresas/localidades',
      name: 'empresas.localidades',
      component: () => import('./paginas/ListaDeLocalidades.vue'),
      meta: { permiso: 'empresas.localidades.ver', titulo: VENTANAS_EMPRESAS.localidades.titulo },
    },
    {
      path: '/empresas/localidades/nuevo',
      name: 'empresas.localidades.nuevo',
      component: () => import('./paginas/FormularioDeLocalidad.vue'),
      meta: { permiso: 'empresas.localidades.crear', titulo: VENTANAS_EMPRESAS.localidades.nuevo },
    },
    {
      path: '/empresas/localidades/:localidadId',
      name: 'empresas.localidades.ficha',
      component: () => import('./paginas/FichaDeLocalidad.vue'),
      props: true,
      meta: { permiso: 'empresas.localidades.ver', titulo: VENTANAS_EMPRESAS.localidades.titulo },
    },
    {
      path: '/empresas/localidades/:localidadId/editar',
      name: 'empresas.localidades.editar',
      component: () => import('./paginas/FormularioDeLocalidad.vue'),
      props: true,
      meta: { permiso: 'empresas.localidades.editar', titulo: VENTANAS_EMPRESAS.localidades.editar },
    },
    {
      path: '/empresas/departamentos',
      name: 'empresas.departamentos',
      component: () => import('./paginas/ListaDeDepartamentos.vue'),
      meta: { permiso: 'empresas.departamentos.ver', titulo: VENTANAS_EMPRESAS.departamentos.titulo },
    },
    {
      path: '/empresas/inmuebles',
      name: 'empresas.inmuebles',
      component: () => import('./paginas/ListaDeInmuebles.vue'),
      meta: { permiso: 'empresas.inmuebles.ver', titulo: VENTANAS_EMPRESAS.inmuebles.titulo },
    },
    {
      path: '/empresas/inmuebles/nuevo',
      name: 'empresas.inmuebles.nuevo',
      component: () => import('./paginas/FormularioDeInmueble.vue'),
      meta: { permiso: 'empresas.inmuebles.crear', titulo: VENTANAS_EMPRESAS.inmuebles.nuevo },
    },
    {
      path: '/empresas/inmuebles/:inmuebleId',
      name: 'empresas.inmuebles.ficha',
      component: () => import('./paginas/FichaDeInmueble.vue'),
      props: true,
      meta: { permiso: 'empresas.inmuebles.ver', titulo: VENTANAS_EMPRESAS.inmuebles.titulo },
    },
    {
      path: '/empresas/inmuebles/:inmuebleId/editar',
      name: 'empresas.inmuebles.editar',
      component: () => import('./paginas/FormularioDeInmueble.vue'),
      props: true,
      meta: { permiso: 'empresas.inmuebles.editar', titulo: VENTANAS_EMPRESAS.inmuebles.editar },
    },
    // generador: rutas
  ],
  menu: [
    {
      clave: 'empresas',
      ordenEnInicio: 9000,
      titulo: NOMBRE_EMPRESAS,
      icono: Building2,
      entradas: [
        {
          titulo: VENTANAS_EMPRESAS.empresas.titulo,
          ruta: '/empresas',
          destacada: 1,
          icono: Building2,
          seccion: 'administracion',
          permiso: 'empresas.ver',
        },
        {
          titulo: VENTANAS_EMPRESAS.tiposDeLocalidad.titulo,
          ruta: '/empresas/tipos-de-localidad',
          icono: MapPinned,
          seccion: 'administracion',
          permiso: 'empresas.tipos-de-localidad.ver',
        },
        {
          titulo: VENTANAS_EMPRESAS.localidades.titulo,
          ruta: '/empresas/localidades',
          icono: MapPin,
          seccion: 'administracion',
          permiso: 'empresas.localidades.ver',
        },
        {
          titulo: VENTANAS_EMPRESAS.departamentos.titulo,
          ruta: '/empresas/departamentos',
          icono: Network,
          seccion: 'administracion',
          permiso: 'empresas.departamentos.ver',
        },
        {
          titulo: VENTANAS_EMPRESAS.inmuebles.titulo,
          ruta: '/empresas/inmuebles',
          icono: Landmark,
          seccion: 'administracion',
          permiso: 'empresas.inmuebles.ver',
        },
        // generador: menu
      ],
    },
  ],
};
