import { Users } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_PLANILLA } from './textos';
import { FileSpreadsheet, UsersRound } from 'lucide-vue-next';
import { VENTANAS_PLANILLA } from './textos';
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
    {
      path: '/planilla/reportes/planilla-del-periodo',
      name: 'planilla.reporte-planilla-del-periodo',
      component: () => import('./paginas/ReporteDePlanillaDelPeriodo.vue'),
      meta: { permiso: 'planilla.planillas.ver', titulo: VENTANAS_PLANILLA.reporteDePlanilla.titulo },
    },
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
          titulo: VENTANAS_PLANILLA.reporteDePlanilla.titulo,
          ruta: '/planilla/reportes/planilla-del-periodo',
          icono: FileSpreadsheet,
          seccion: 'reportes',
          permiso: 'planilla.planillas.ver',
        },
        // generador: menu
      ],
    },
  ],
};
