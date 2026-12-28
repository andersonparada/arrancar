import { CalendarDays, Gift, HandCoins, PenLine, Receipt, ShieldCheck, UserX } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_PLANILLA } from './textos';

/** Las pantallas de operación: planillas, captura de novedades y asistencia del día (celular). */
export const RUTAS_DE_OPERACION: RouteRecordRaw[] = [
  {
    path: '/planilla/dia',
    name: 'planilla.dia',
    component: () => import('./paginas/ElDiaDeLaCuadrilla.vue'),
    meta: { permiso: 'planilla.dias-de-cuadrilla.crear', titulo: VENTANAS_PLANILLA.diaDeCuadrilla.titulo },
  },
  {
    path: '/planilla/dia/hoja',
    name: 'planilla.dia.hoja',
    component: () => import('./paginas/HojaSemanal.vue'),
    meta: { permiso: 'planilla.dias-de-cuadrilla.crear', titulo: VENTANAS_PLANILLA.hojaSemanal.titulo },
  },
  {
    path: '/planilla/faltas',
    name: 'planilla.faltas',
    component: () => import('./paginas/FaltasPorClasificar.vue'),
    meta: {
      permiso: 'planilla.novedades.crear',
      ademasPermisos: ['planilla.dias-de-cuadrilla.ver'],
      titulo: VENTANAS_PLANILLA.faltasPorClasificar.titulo,
    },
  },
  {
    path: '/planilla/planillas',
    name: 'planilla.planillas',
    component: () => import('./paginas/ListaDePlanillas.vue'),
    meta: { permiso: 'planilla.planillas.ver', titulo: VENTANAS_PLANILLA.planillas.titulo },
  },
  {
    path: '/planilla/planillas/:planillaId',
    name: 'planilla.planillas.ficha',
    component: () => import('./paginas/FichaDePlanilla.vue'),
    props: true,
    meta: { permiso: 'planilla.planillas.ver', titulo: VENTANAS_PLANILLA.planillas.titulo },
  },
  {
    path: '/planilla/planillas/:planillaId/novedades',
    name: 'planilla.planillas.novedades',
    component: () => import('./paginas/CapturaDeNovedades.vue'),
    props: true,
    meta: { permiso: 'planilla.planillas.calcular', titulo: VENTANAS_PLANILLA.capturaDeNovedades.titulo },
  },
  {
    path: '/planilla/planillas/:planillaId/pagar',
    name: 'planilla.planillas.pagar',
    component: () => import('./paginas/PagarPlanilla.vue'),
    props: true,
    meta: { permiso: 'planilla.pagos.pagar', titulo: VENTANAS_PLANILLA.pagos.titulo },
  },
  {
    path: '/planilla/bono-14',
    name: 'planilla.bono-14',
    component: () => import('./paginas/PantallaDeBono14.vue'),
    meta: { permiso: 'planilla.planillas.ver', titulo: VENTANAS_PLANILLA.bono14.titulo },
  },
  {
    path: '/planilla/pagos',
    name: 'planilla.pagos',
    component: () => import('./paginas/PagosYRetiros.vue'),
    meta: { permiso: 'planilla.pagos.ver', titulo: VENTANAS_PLANILLA.pagos.titulo },
  },
  {
    path: '/planilla/pagos/:pagoId',
    name: 'planilla.pagos.ficha',
    component: () => import('./paginas/FichaDePago.vue'),
    props: true,
    meta: { permiso: 'planilla.pagos.ver', titulo: VENTANAS_PLANILLA.pagos.titulo },
  },
  {
    path: '/planilla/retiros/:retiroId',
    name: 'planilla.retiros.ficha',
    component: () => import('./paginas/FichaDeRetiro.vue'),
    props: true,
    meta: { permiso: 'planilla.pagos.ver', titulo: VENTANAS_PLANILLA.pagos.titulo },
  },
  {
    path: '/planilla/autorizaciones-de-embargos',
    name: 'planilla.autorizaciones-de-embargos',
    component: () => import('./paginas/AutorizacionesDeEmbargos.vue'),
    meta: {
      permiso: 'planilla.embargos.ver',
      ademasPermisos: ['planilla.montos.ver'],
      titulo: VENTANAS_PLANILLA.autorizacionesDeEmbargos.titulo,
    },
  },
  {
    path: '/planilla/recibos-para-firmar',
    name: 'planilla.recibos-para-firmar',
    component: () => import('./paginas/RecibosParaFirmar.vue'),
    meta: { permiso: 'planilla.pagos.pagar', titulo: VENTANAS_PLANILLA.recibosParaFirmar.titulo },
  },
  {
    path: '/planilla/asistencia',
    name: 'planilla.asistencia',
    component: () => import('./paginas/AsistenciaDeLaCuadrilla.vue'),
    meta: { permiso: 'planilla.novedades.crear', titulo: VENTANAS_PLANILLA.asistenciaDeCuadrilla.titulo },
  },
];

export const ENTRADAS_DE_OPERACION: EntradaMenu[] = [
  {
    titulo: VENTANAS_PLANILLA.diaDeCuadrilla.titulo,
    ruta: '/planilla/dia',
    // Solo se destaca donde hay campo: una oficina o un comercio no anota cuadrillas.
    destacada: ({ moduloActivo }) => (moduloActivo('cultivos') || moduloActivo('ganaderia') ? 1 : false),
    icono: CalendarDays,
    seccion: 'operacion',
    permiso: 'planilla.dias-de-cuadrilla.crear',
  },
  {
    titulo: VENTANAS_PLANILLA.faltasPorClasificar.titulo,
    ruta: '/planilla/faltas',
    icono: UserX,
    seccion: 'operacion',
    permiso: 'planilla.novedades.crear',
    ademasPermisos: ['planilla.dias-de-cuadrilla.ver'],
  },
  {
    titulo: VENTANAS_PLANILLA.planillas.titulo,
    ruta: '/planilla/planillas',
    destacada: 2,
    icono: Receipt,
    seccion: 'operacion',
    permiso: 'planilla.planillas.ver',
  },
  {
    titulo: VENTANAS_PLANILLA.bono14.titulo,
    ruta: '/planilla/bono-14',
    icono: Gift,
    seccion: 'operacion',
    permiso: 'planilla.planillas.ver',
  },
  {
    titulo: VENTANAS_PLANILLA.pagos.titulo,
    ruta: '/planilla/pagos',
    icono: HandCoins,
    seccion: 'operacion',
    permiso: 'planilla.pagos.ver',
    requiereModulo: 'bancos',
  },
  // La misma pantalla sin Bancos: no hay retiros que ofrecer (los guardados se ven dentro).
  {
    titulo: VENTANAS_PLANILLA.pagos.tituloSinRetiros,
    ruta: '/planilla/pagos',
    icono: HandCoins,
    seccion: 'operacion',
    permiso: 'planilla.pagos.ver',
    disponible: ({ moduloActivo }) => !moduloActivo('bancos'),
  },
  {
    titulo: VENTANAS_PLANILLA.autorizacionesDeEmbargos.titulo,
    ruta: '/planilla/autorizaciones-de-embargos',
    icono: ShieldCheck,
    seccion: 'operacion',
    permiso: 'planilla.embargos.ver',
    ademasPermisos: ['planilla.montos.ver'],
  },
  {
    titulo: VENTANAS_PLANILLA.recibosParaFirmar.titulo,
    ruta: '/planilla/recibos-para-firmar',
    icono: PenLine,
    seccion: 'operacion',
    permiso: 'planilla.pagos.pagar',
    // Sin Bancos no se abren retiros; a la hoja de uno que quedó abierto se llega desde su ficha.
    requiereModulo: 'bancos',
  },
];
