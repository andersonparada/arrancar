import {
  Briefcase,
  Building2,
  FileSpreadsheet,
  ListChecks,
  PackageOpen,
  UserRound,
  Users,
  UsersRound,
} from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { ENTRADAS_DE_DESCUENTOS, RUTAS_DE_DESCUENTOS } from './descuentos-del-modulo';
import { ENTRADAS_DE_DECLARACIONES, RUTAS_DE_DECLARACIONES } from './declaraciones-del-modulo';
import { ENTRADAS_DE_OPERACION, RUTAS_DE_OPERACION } from './operacion-del-modulo';
import { ENTRADAS_DE_REPORTES, RUTAS_DE_REPORTES } from './reportes-del-modulo';
import { RUTAS_DE_SOPORTE } from './soporte-del-modulo';
import { NOMBRE_PLANILLA, VENTANAS_PLANILLA } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Planilla. Un grupo sin opciones no se muestra. */
export const moduloPlanilla: DefinicionModuloCliente = {
  clave: 'planilla',
  rutas: [
    {
      path: '/planilla/grupos-de-pago',
      name: 'planilla.grupos-de-pago',
      component: () => import('./paginas/ListaDeGruposDePago.vue'),
      meta: { permiso: 'planilla.grupos-de-pago.ver', titulo: VENTANAS_PLANILLA.gruposDePago.titulo },
    },
    ...RUTAS_DE_SOPORTE,
    {
      path: '/planilla/conceptos',
      name: 'planilla.conceptos',
      component: () => import('./paginas/ListaDeConceptos.vue'),
      meta: { permiso: 'planilla.conceptos.ver', titulo: VENTANAS_PLANILLA.conceptos.titulo },
    },
    {
      path: '/planilla/conceptos/nuevo',
      name: 'planilla.conceptos.nuevo',
      component: () => import('./paginas/FormularioDeConcepto.vue'),
      meta: { permiso: 'planilla.conceptos.crear', titulo: VENTANAS_PLANILLA.conceptos.nuevo },
    },
    {
      path: '/planilla/conceptos/:conceptoId/editar',
      name: 'planilla.conceptos.editar',
      component: () => import('./paginas/FormularioDeConcepto.vue'),
      props: true,
      meta: { permiso: 'planilla.conceptos.editar', titulo: VENTANAS_PLANILLA.conceptos.editar },
    },
    {
      path: '/planilla/datos-patronales',
      name: 'planilla.datos-patronales',
      component: () => import('./paginas/DatosPatronales.vue'),
      meta: { permiso: 'planilla.datos-patronales.ver', titulo: VENTANAS_PLANILLA.datosPatronales.titulo },
    },
    {
      path: '/planilla/puestos',
      name: 'planilla.puestos',
      component: () => import('./paginas/ListaDePuestos.vue'),
      meta: { permiso: 'planilla.puestos.ver', titulo: VENTANAS_PLANILLA.puestos.titulo },
    },
    {
      path: '/planilla/puestos/nuevo',
      name: 'planilla.puestos.nuevo',
      component: () => import('./paginas/FormularioDePuesto.vue'),
      meta: { permiso: 'planilla.puestos.crear', titulo: VENTANAS_PLANILLA.puestos.nuevo },
    },
    {
      path: '/planilla/puestos/:puestoId',
      name: 'planilla.puestos.ficha',
      component: () => import('./paginas/FichaDePuesto.vue'),
      props: true,
      meta: { permiso: 'planilla.puestos.ver', titulo: VENTANAS_PLANILLA.puestos.titulo },
    },
    {
      path: '/planilla/puestos/:puestoId/editar',
      name: 'planilla.puestos.editar',
      component: () => import('./paginas/FormularioDePuesto.vue'),
      props: true,
      meta: { permiso: 'planilla.puestos.editar', titulo: VENTANAS_PLANILLA.puestos.editar },
    },
    {
      path: '/planilla/trabajadores',
      name: 'planilla.trabajadores',
      component: () => import('./paginas/ListaDeTrabajadores.vue'),
      meta: { permiso: 'planilla.trabajadores.ver', titulo: VENTANAS_PLANILLA.trabajadores.titulo },
    },
    {
      path: '/planilla/trabajadores/nuevo',
      name: 'planilla.trabajadores.nuevo',
      component: () => import('./paginas/FormularioDeTrabajador.vue'),
      meta: { permiso: 'planilla.trabajadores.crear', titulo: VENTANAS_PLANILLA.trabajadores.nuevo },
    },
    {
      path: '/planilla/trabajadores/alta-rapida',
      name: 'planilla.trabajadores.alta-rapida',
      component: () => import('./paginas/AltaRapidaDeTrabajadores.vue'),
      meta: { permiso: 'planilla.trabajadores.crear', titulo: VENTANAS_PLANILLA.trabajadores.altaRapida },
    },
    {
      path: '/planilla/trabajadores/terminar-temporada',
      name: 'planilla.trabajadores.terminar-temporada',
      component: () => import('./paginas/TerminarTemporada.vue'),
      meta: { permiso: 'planilla.trabajadores.editar', titulo: VENTANAS_PLANILLA.trabajadores.terminarTemporada },
    },
    {
      path: '/planilla/trabajadores/:trabajadorId',
      name: 'planilla.trabajadores.ficha',
      component: () => import('./paginas/FichaDeTrabajador.vue'),
      props: true,
      meta: { permiso: 'planilla.trabajadores.ver', titulo: VENTANAS_PLANILLA.trabajadores.titulo },
    },
    {
      path: '/planilla/trabajadores/:trabajadorId/editar',
      name: 'planilla.trabajadores.editar',
      component: () => import('./paginas/FormularioDeTrabajador.vue'),
      props: true,
      meta: { permiso: 'planilla.trabajadores.editar', titulo: VENTANAS_PLANILLA.trabajadores.editar },
    },
    {
      path: '/planilla/reportes/planilla-del-periodo',
      name: 'planilla.reporte-planilla-del-periodo',
      component: () => import('./paginas/ReporteDePlanillaDelPeriodo.vue'),
      meta: { permiso: 'planilla.planillas.ver', titulo: VENTANAS_PLANILLA.reporteDePlanilla.titulo },
    },
    {
      path: '/planilla/saldos-iniciales',
      name: 'planilla.saldos-iniciales',
      component: () => import('./paginas/SaldosIniciales.vue'),
      meta: {
        permiso: 'planilla.saldos-iniciales.ver',
        ademasPermisos: ['planilla.montos.ver'],
        titulo: VENTANAS_PLANILLA.saldosIniciales.titulo,
      },
    },
    ...RUTAS_DE_DESCUENTOS,
    ...RUTAS_DE_REPORTES,
    ...RUTAS_DE_OPERACION,
    ...RUTAS_DE_DECLARACIONES,
    // generador: rutas
  ],
  menu: [
    {
      clave: 'planilla',
      titulo: NOMBRE_PLANILLA,
      icono: Users,
      entradas: [
        {
          titulo: VENTANAS_PLANILLA.gruposDePago.titulo,
          ruta: '/planilla/grupos-de-pago',
          icono: UsersRound,
          seccion: 'administracion',
          permiso: 'planilla.grupos-de-pago.ver',
        },
        {
          titulo: VENTANAS_PLANILLA.conceptos.titulo,
          ruta: '/planilla/conceptos',
          icono: ListChecks,
          seccion: 'administracion',
          permiso: 'planilla.conceptos.ver',
        },
        {
          titulo: VENTANAS_PLANILLA.datosPatronales.titulo,
          ruta: '/planilla/datos-patronales',
          icono: Building2,
          seccion: 'administracion',
          permiso: 'planilla.datos-patronales.ver',
        },
        {
          titulo: VENTANAS_PLANILLA.puestos.titulo,
          ruta: '/planilla/puestos',
          icono: Briefcase,
          seccion: 'administracion',
          permiso: 'planilla.puestos.ver',
        },
        {
          titulo: VENTANAS_PLANILLA.trabajadores.titulo,
          ruta: '/planilla/trabajadores',
          icono: UserRound,
          seccion: 'administracion',
          permiso: 'planilla.trabajadores.ver',
        },
        {
          titulo: VENTANAS_PLANILLA.reporteDePlanilla.titulo,
          ruta: '/planilla/reportes/planilla-del-periodo',
          icono: FileSpreadsheet,
          seccion: 'reportes',
          permiso: 'planilla.planillas.ver',
        },
        {
          titulo: VENTANAS_PLANILLA.saldosIniciales.titulo,
          ruta: '/planilla/saldos-iniciales',
          icono: PackageOpen,
          seccion: 'administracion',
          permiso: 'planilla.saldos-iniciales.ver',
          ademasPermisos: ['planilla.montos.ver'],
        },
        ...ENTRADAS_DE_DESCUENTOS,
        ...ENTRADAS_DE_REPORTES,
        ...ENTRADAS_DE_OPERACION,
        ...ENTRADAS_DE_DECLARACIONES,
        // generador: menu
      ],
    },
  ],
};
