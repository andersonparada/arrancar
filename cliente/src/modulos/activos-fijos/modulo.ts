import { Landmark } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_ACTIVOS_FIJOS } from './textos';
import { CalendarCheck, ClipboardList, Inbox, Package, QrCode, Scale, Shapes } from 'lucide-vue-next';
import { VENTANAS_ACTIVOS_FIJOS } from './textos';
import { ENTRADAS_DE_REPORTES, RUTAS_DE_REPORTES } from './reportes-del-modulo';
// generador: importaciones

/** Rutas y menú del módulo Activos fijos. Un grupo sin opciones no se muestra. */
export const moduloActivosFijos: DefinicionModuloCliente = {
  clave: 'activos-fijos',
  rutas: [
    {
      path: '/activos-fijos/clases',
      name: 'activos-fijos.clases',
      component: () => import('./paginas/ListaDeClases.vue'),
      meta: { permiso: 'activos-fijos.clases.ver', titulo: VENTANAS_ACTIVOS_FIJOS.clases.titulo },
    },
    {
      path: '/activos-fijos/activos',
      name: 'activos-fijos.activos',
      component: () => import('./paginas/ListaDeActivos.vue'),
      meta: { permiso: 'activos-fijos.activos.ver', titulo: VENTANAS_ACTIVOS_FIJOS.activos.titulo },
    },
    {
      path: '/activos-fijos/activos/nuevo',
      name: 'activos-fijos.activos.nuevo',
      component: () => import('./paginas/FormularioDeActivo.vue'),
      meta: { permiso: 'activos-fijos.activos.crear', titulo: VENTANAS_ACTIVOS_FIJOS.activos.nuevo },
    },
    {
      path: '/activos-fijos/activos/:activoId',
      name: 'activos-fijos.activos.ficha',
      component: () => import('./paginas/FichaDeActivo.vue'),
      props: true,
      meta: { permiso: 'activos-fijos.activos.ver', titulo: VENTANAS_ACTIVOS_FIJOS.activos.titulo },
    },
    {
      path: '/activos-fijos/etiquetas',
      name: 'activos-fijos.etiquetas',
      component: () => import('./paginas/EtiquetasDeActivos.vue'),
      meta: { permiso: 'activos-fijos.activos.ver', titulo: VENTANAS_ACTIVOS_FIJOS.etiquetas.titulo },
    },
    {
      path: '/activos-fijos/traslados/:grupoId/boleta',
      name: 'activos-fijos.boleta',
      component: () => import('./paginas/BoletaDeTraslado.vue'),
      props: true,
      meta: { permiso: 'activos-fijos.activos.ver', titulo: VENTANAS_ACTIVOS_FIJOS.boleta.titulo },
    },
    {
      path: '/activos-fijos/bajas/:bajaId/acta',
      name: 'activos-fijos.acta-de-baja',
      component: () => import('./paginas/ActaDeBaja.vue'),
      props: true,
      meta: { permiso: 'activos-fijos.activos.ver', titulo: VENTANAS_ACTIVOS_FIJOS.actaDeBaja.titulo },
    },
    {
      path: '/activos-fijos/por-capitalizar',
      name: 'activos-fijos.por-capitalizar',
      component: () => import('./paginas/PorCapitalizar.vue'),
      meta: { permiso: 'activos-fijos.bandeja.ver', titulo: VENTANAS_ACTIVOS_FIJOS.porCapitalizar.titulo },
    },
    {
      path: '/activos-fijos/depreciacion',
      name: 'activos-fijos.depreciacion',
      component: () => import('./paginas/CierreDeDepreciacion.vue'),
      meta: { permiso: 'activos-fijos.depreciacion.ver', titulo: VENTANAS_ACTIVOS_FIJOS.depreciacion.titulo },
    },
    {
      path: '/activos-fijos/saldos-iniciales',
      name: 'activos-fijos.saldos-iniciales',
      component: () => import('./paginas/ListaDeSaldosIniciales.vue'),
      meta: { permiso: 'activos-fijos.saldos-iniciales.ver', titulo: VENTANAS_ACTIVOS_FIJOS.saldosIniciales.titulo },
    },
    {
      path: '/activos-fijos/saldos-iniciales/nuevo',
      name: 'activos-fijos.saldos-iniciales.nuevo',
      component: () => import('./paginas/FormularioDeSaldoInicial.vue'),
      meta: { permiso: 'activos-fijos.saldos-iniciales.crear', titulo: VENTANAS_ACTIVOS_FIJOS.saldosIniciales.nuevo },
    },
    {
      path: '/activos-fijos/saldos-iniciales/:activoId/editar',
      name: 'activos-fijos.saldos-iniciales.editar',
      component: () => import('./paginas/FormularioDeSaldoInicial.vue'),
      props: true,
      meta: { permiso: 'activos-fijos.saldos-iniciales.editar', titulo: VENTANAS_ACTIVOS_FIJOS.saldosIniciales.editar },
    },
    ...RUTAS_DE_REPORTES,
    {
      path: '/activos-fijos/inventarios',
      name: 'activos-fijos.inventarios',
      component: () => import('./paginas/ListaDeInventarios.vue'),
      meta: { permiso: 'activos-fijos.inventarios.ver', titulo: VENTANAS_ACTIVOS_FIJOS.inventarios.titulo },
    },
    {
      path: '/activos-fijos/inventarios/:inventarioId',
      name: 'activos-fijos.inventarios.inventario',
      component: () => import('./paginas/PantallaDeInventario.vue'),
      props: true,
      meta: { permiso: 'activos-fijos.inventarios.ver', titulo: VENTANAS_ACTIVOS_FIJOS.inventarios.titulo },
    },
    // generador: rutas
  ],
  menu: [
    {
      clave: 'activos-fijos',
      titulo: NOMBRE_ACTIVOS_FIJOS,
      icono: Landmark,
      entradas: [
        {
          titulo: VENTANAS_ACTIVOS_FIJOS.activos.titulo,
          ruta: '/activos-fijos/activos',
          destacada: 1,
          icono: Package,
          seccion: 'operacion',
          permiso: 'activos-fijos.activos.ver',
        },
        {
          titulo: VENTANAS_ACTIVOS_FIJOS.etiquetas.titulo,
          ruta: '/activos-fijos/etiquetas',
          icono: QrCode,
          seccion: 'operacion',
          permiso: 'activos-fijos.activos.ver',
        },
        {
          titulo: VENTANAS_ACTIVOS_FIJOS.porCapitalizar.titulo,
          ruta: '/activos-fijos/por-capitalizar',
          icono: Inbox,
          seccion: 'operacion',
          permiso: 'activos-fijos.bandeja.ver',
        },
        {
          titulo: VENTANAS_ACTIVOS_FIJOS.depreciacion.titulo,
          ruta: '/activos-fijos/depreciacion',
          icono: CalendarCheck,
          seccion: 'operacion',
          permiso: 'activos-fijos.depreciacion.ver',
        },
        {
          titulo: VENTANAS_ACTIVOS_FIJOS.inventarios.titulo,
          ruta: '/activos-fijos/inventarios',
          icono: ClipboardList,
          seccion: 'operacion',
          permiso: 'activos-fijos.inventarios.ver',
        },
        {
          titulo: VENTANAS_ACTIVOS_FIJOS.saldosIniciales.titulo,
          ruta: '/activos-fijos/saldos-iniciales',
          icono: Scale,
          seccion: 'administracion',
          permiso: 'activos-fijos.saldos-iniciales.ver',
        },
        {
          titulo: VENTANAS_ACTIVOS_FIJOS.clases.titulo,
          ruta: '/activos-fijos/clases',
          icono: Shapes,
          seccion: 'administracion',
          permiso: 'activos-fijos.clases.ver',
        },
        ...ENTRADAS_DE_REPORTES,
        // generador: menu
      ],
    },
  ],
};
