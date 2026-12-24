import {
  CalendarDays,
  ClipboardList,
  FlaskConical,
  Inbox,
  ListChecks,
  Split,
  Tractor,
  TrendingDown,
  Wheat,
} from 'lucide-vue-next';
import type { EntradaMenu } from '@/modulos/core/tipos';
import type { RouteRecordRaw } from 'vue-router';
import { CON_COSTOS_POR_ASIGNAR } from './composables/asignaciones/detalles-de-asignacion';
import { VENTANAS_CULTIVOS } from './textos';

/** Campo se abre con cualquiera de los permisos de registrar; cada botón se ve según el suyo (respuesta del 2026-12-15). */
export const PERMISOS_DE_REGISTRAR_EN_CAMPO = [
  'cultivos.labores.crear',
  'cultivos.aplicaciones.crear',
  'cultivos.cosechas.crear',
  'cultivos.perdidas.crear',
];

/** Las rutas de la operación del campo: Campo, Registrar labor, Aplicar insumos y las listas de Labores y Aplicaciones. */
export const RUTAS_DE_CAMPO: RouteRecordRaw[] = [
  {
    path: '/cultivos/campo',
    name: 'cultivos.campo',
    component: () => import('./paginas/InicioDeCampo.vue'),
    meta: { algunPermiso: PERMISOS_DE_REGISTRAR_EN_CAMPO, titulo: VENTANAS_CULTIVOS.campo.titulo },
  },
  {
    path: '/cultivos/campo/labor',
    name: 'cultivos.campo.labor',
    component: () => import('./paginas/RegistrarLabor.vue'),
    meta: { permiso: 'cultivos.labores.crear', titulo: VENTANAS_CULTIVOS.registrarLabor.titulo },
  },
  {
    path: '/cultivos/campo/insumos',
    name: 'cultivos.campo.insumos',
    component: () => import('./paginas/RegistrarAplicacion.vue'),
    meta: { permiso: 'cultivos.aplicaciones.crear', titulo: VENTANAS_CULTIVOS.aplicarInsumos.titulo },
  },
  {
    path: '/cultivos/aplicaciones',
    name: 'cultivos.aplicaciones',
    component: () => import('./paginas/ListaDeAplicaciones.vue'),
    meta: { permiso: 'cultivos.aplicaciones.ver', titulo: VENTANAS_CULTIVOS.aplicaciones.titulo },
  },
  {
    path: '/cultivos/asignar-costos',
    name: 'cultivos.asignar-costos',
    component: () => import('./paginas/AsignarCostos.vue'),
    meta: {
      ...CON_COSTOS_POR_ASIGNAR,
      permiso: 'cultivos.asignaciones.crear',
      ademasPermisos: ['cultivos.asignaciones.ver', 'cultivos.costos.ver'],
      titulo: VENTANAS_CULTIVOS.asignarCostos.titulo,
    },
  },
  {
    path: '/cultivos/asignaciones',
    name: 'cultivos.asignaciones',
    component: () => import('./paginas/ListaDeAsignaciones.vue'),
    meta: {
      permiso: 'cultivos.asignaciones.ver',
      ademasPermisos: ['cultivos.costos.ver'],
      titulo: VENTANAS_CULTIVOS.asignaciones.titulo,
    },
  },
  {
    path: '/cultivos/renta-en-especie',
    name: 'cultivos.renta-en-especie',
    component: () => import('./paginas/RentaEnEspecie.vue'),
    meta: {
      permiso: 'cultivos.asignaciones.crear',
      ademasPermisos: [
        'cultivos.asignaciones.ver',
        'cultivos.costos.ver',
        'parcelas.contratos.ver',
        'inventarios.articulos.ver',
      ],
      titulo: VENTANAS_CULTIVOS.rentaEnEspecie.titulo,
    },
  },
  {
    path: '/cultivos/repartos',
    name: 'cultivos.repartos',
    component: () => import('./paginas/ListaDeRepartos.vue'),
    meta: {
      permiso: 'cultivos.repartos.ver',
      ademasPermisos: ['cultivos.costos.ver'],
      titulo: VENTANAS_CULTIVOS.repartos.titulo,
    },
  },
  {
    path: '/cultivos/depreciacion',
    name: 'cultivos.depreciacion',
    component: () => import('./paginas/ListaDeCargos.vue'),
    meta: {
      permiso: 'cultivos.cargos-por-depreciacion.ver',
      ademasPermisos: ['cultivos.costos.ver'],
      titulo: VENTANAS_CULTIVOS.cargosDeDepreciacion.titulo,
    },
  },
  {
    path: '/cultivos/labores',
    name: 'cultivos.labores',
    component: () => import('./paginas/ListaDeLabores.vue'),
    meta: { permiso: 'cultivos.labores.ver', titulo: VENTANAS_CULTIVOS.labores.titulo },
  },
];

/** Las entradas del menú de Operación del campo. */
export const ENTRADAS_DE_CAMPO: EntradaMenu[] = [
  {
    titulo: VENTANAS_CULTIVOS.campo.titulo,
    ruta: '/cultivos/campo',
    icono: Tractor,
    seccion: 'operacion',
    algunPermiso: PERMISOS_DE_REGISTRAR_EN_CAMPO,
  },
  // La misma pantalla de Planilla (§11.1): Cultivos no importa nada de ella.
  {
    titulo: VENTANAS_CULTIVOS.diaDeCuadrilla.titulo,
    ruta: '/planilla/dia',
    icono: CalendarDays,
    seccion: 'operacion',
    permiso: 'planilla.dias-de-cuadrilla.crear',
    requiereModulo: 'planilla',
  },
  {
    titulo: VENTANAS_CULTIVOS.labores.titulo,
    ruta: '/cultivos/labores',
    icono: ClipboardList,
    seccion: 'operacion',
    permiso: 'cultivos.labores.ver',
  },
  {
    titulo: VENTANAS_CULTIVOS.aplicaciones.titulo,
    ruta: '/cultivos/aplicaciones',
    icono: FlaskConical,
    seccion: 'operacion',
    permiso: 'cultivos.aplicaciones.ver',
  },
  {
    titulo: VENTANAS_CULTIVOS.asignarCostos.titulo,
    ruta: '/cultivos/asignar-costos',
    icono: Inbox,
    seccion: 'operacion',
    ...CON_COSTOS_POR_ASIGNAR,
    permiso: 'cultivos.asignaciones.crear',
    ademasPermisos: ['cultivos.asignaciones.ver', 'cultivos.costos.ver'],
  },
  {
    titulo: VENTANAS_CULTIVOS.asignaciones.titulo,
    ruta: '/cultivos/asignaciones',
    icono: ListChecks,
    seccion: 'operacion',
    permiso: 'cultivos.asignaciones.ver',
    ademasPermisos: ['cultivos.costos.ver'],
  },
  {
    titulo: VENTANAS_CULTIVOS.rentaEnEspecie.titulo,
    ruta: '/cultivos/renta-en-especie',
    icono: Wheat,
    seccion: 'operacion',
    permiso: 'cultivos.asignaciones.crear',
    ademasPermisos: [
      'cultivos.asignaciones.ver',
      'cultivos.costos.ver',
      'parcelas.contratos.ver',
      'inventarios.articulos.ver',
    ],
  },
  {
    titulo: VENTANAS_CULTIVOS.repartos.titulo,
    ruta: '/cultivos/repartos',
    icono: Split,
    seccion: 'operacion',
    permiso: 'cultivos.repartos.ver',
    ademasPermisos: ['cultivos.costos.ver'],
  },
  {
    titulo: VENTANAS_CULTIVOS.cargosDeDepreciacion.titulo,
    ruta: '/cultivos/depreciacion',
    icono: TrendingDown,
    seccion: 'operacion',
    // Solo el menú: la ruta sigue abierta para lo que se cargó antes (se llega desde Repartos).
    requiereModulo: 'activos-fijos',
    permiso: 'cultivos.cargos-por-depreciacion.ver',
    ademasPermisos: ['cultivos.costos.ver'],
  },
];
