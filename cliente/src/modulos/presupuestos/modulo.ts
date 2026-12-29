import { Calculator, ListTree } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_PRESUPUESTOS, VENTANAS_PRESUPUESTOS } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Presupuestos. Un grupo sin opciones no se muestra. */
export const moduloPresupuestos: DefinicionModuloCliente = {
  clave: 'presupuestos',
  rutas: [
    {
      path: '/presupuestos/rubros',
      name: 'presupuestos.rubros',
      component: () => import('./paginas/ListaDeRubros.vue'),
      meta: { permiso: 'presupuestos.rubros.ver', titulo: VENTANAS_PRESUPUESTOS.rubros.titulo },
    },
    {
      path: '/presupuestos/presupuestos',
      name: 'presupuestos.presupuestos',
      component: () => import('./paginas/ListaDePresupuestos.vue'),
      meta: { permiso: 'presupuestos.presupuestos.ver', titulo: VENTANAS_PRESUPUESTOS.presupuestos.titulo },
    },
    {
      path: '/presupuestos/presupuestos/nuevo',
      name: 'presupuestos.presupuestos.nuevo',
      component: () => import('./paginas/FormularioDePresupuesto.vue'),
      meta: { permiso: 'presupuestos.presupuestos.crear', titulo: VENTANAS_PRESUPUESTOS.presupuestos.nuevo },
    },
    {
      path: '/presupuestos/presupuestos/:presupuestoId',
      name: 'presupuestos.presupuestos.ficha',
      component: () => import('./paginas/FichaDePresupuesto.vue'),
      props: true,
      meta: { permiso: 'presupuestos.presupuestos.ver', titulo: VENTANAS_PRESUPUESTOS.presupuestos.titulo },
    },
    {
      path: '/presupuestos/presupuestos/:presupuestoId/editar',
      name: 'presupuestos.presupuestos.editar',
      component: () => import('./paginas/FormularioDePresupuesto.vue'),
      props: true,
      meta: { permiso: 'presupuestos.presupuestos.editar', titulo: VENTANAS_PRESUPUESTOS.presupuestos.editar },
    },
    // generador: rutas
  ],
  menu: [
    {
      clave: 'presupuestos',
      titulo: NOMBRE_PRESUPUESTOS,
      icono: Calculator,
      entradas: [
        {
          titulo: VENTANAS_PRESUPUESTOS.presupuestos.titulo,
          ruta: '/presupuestos/presupuestos',
          icono: Calculator,
          seccion: 'administracion',
          permiso: 'presupuestos.presupuestos.ver',
          destacada: 1,
        },
        {
          titulo: VENTANAS_PRESUPUESTOS.rubros.titulo,
          ruta: '/presupuestos/rubros',
          icono: ListTree,
          seccion: 'administracion',
          permiso: 'presupuestos.rubros.ver',
        },
        // generador: menu
      ],
    },
  ],
};
