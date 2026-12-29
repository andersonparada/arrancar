import { BookOpenCheck, BookText, CalendarCheck, Flag, Link2, ListTree, Printer } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { ENTRADAS_DE_REPORTES, RUTAS_DE_REPORTES } from './reportes-del-modulo';
import { ENTRADAS_DE_ESTADOS, RUTAS_DE_ESTADOS } from './estados-del-modulo';
import { NOMBRE_CONTABILIDAD, VENTANAS_CONTABILIDAD } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Contabilidad. Un grupo sin opciones no se muestra. */
export const moduloContabilidad: DefinicionModuloCliente = {
  clave: 'contabilidad',
  rutas: [
    {
      path: '/contabilidad/inicio',
      name: 'contabilidad.inicio',
      component: () => import('./paginas/InicioDeContabilidad.vue'),
      meta: { permiso: 'contabilidad.inicio.ver', titulo: VENTANAS_CONTABILIDAD.inicio.titulo },
    },
    {
      path: '/contabilidad/nomenclatura',
      name: 'contabilidad.nomenclatura',
      component: () => import('./paginas/NomenclaturaContable.vue'),
      meta: { permiso: 'contabilidad.cuentas.ver', titulo: VENTANAS_CONTABILIDAD.nomenclatura.titulo },
    },
    {
      path: '/contabilidad/enlaces',
      name: 'contabilidad.enlaces',
      component: () => import('./paginas/EnlacesContables.vue'),
      meta: { permiso: 'contabilidad.enlaces.ver', titulo: VENTANAS_CONTABILIDAD.enlaces.titulo },
    },
    {
      path: '/contabilidad/partidas',
      name: 'contabilidad.partidas',
      component: () => import('./paginas/ListaDePartidas.vue'),
      meta: { permiso: 'contabilidad.partidas.ver', titulo: VENTANAS_CONTABILIDAD.partidas.titulo },
    },
    {
      path: '/contabilidad/partidas/nueva',
      name: 'contabilidad.partidas.nueva',
      component: () => import('./paginas/FormularioDePartida.vue'),
      meta: { permiso: 'contabilidad.partidas.crear', titulo: VENTANAS_CONTABILIDAD.partidas.nueva },
    },
    {
      path: '/contabilidad/partidas/:partidaId',
      name: 'contabilidad.partidas.ficha',
      component: () => import('./paginas/FichaDePartida.vue'),
      props: true,
      meta: { permiso: 'contabilidad.partidas.ver', titulo: VENTANAS_CONTABILIDAD.partidas.ficha },
    },
    {
      path: '/contabilidad/partidas/:partidaId/editar',
      name: 'contabilidad.partidas.editar',
      component: () => import('./paginas/FormularioDePartida.vue'),
      props: true,
      meta: { permiso: 'contabilidad.partidas.crear', titulo: VENTANAS_CONTABILIDAD.partidas.editar },
    },
    ...RUTAS_DE_REPORTES,
    {
      path: '/contabilidad/cierre',
      name: 'contabilidad.cierre',
      component: () => import('./paginas/CierreDeMes.vue'),
      meta: { permiso: 'contabilidad.periodos.ver', titulo: VENTANAS_CONTABILIDAD.cierre.titulo },
    },
    {
      path: '/contabilidad/cierre/:ejercicio(\\d{4})',
      name: 'contabilidad.cierre.anio',
      component: () => import('./paginas/CierreDelAnio.vue'),
      props: true,
      meta: { permiso: 'contabilidad.periodos.ver', titulo: VENTANAS_CONTABILIDAD.cierre.anio },
    },
    {
      path: '/contabilidad/impresion-de-libros',
      name: 'contabilidad.impresiones',
      component: () => import('./paginas/ImpresionDeLibros.vue'),
      meta: { permiso: 'contabilidad.impresiones.ver', titulo: VENTANAS_CONTABILIDAD.impresiones.titulo },
    },
    ...RUTAS_DE_ESTADOS,
    // generador: rutas
  ],
  menu: [
    {
      clave: 'contabilidad',
      titulo: NOMBRE_CONTABILIDAD,
      icono: BookOpenCheck,
      ordenEnInicio: 900,
      entradas: [
        {
          titulo: VENTANAS_CONTABILIDAD.inicio.titulo,
          ruta: '/contabilidad/inicio',
          icono: Flag,
          seccion: 'administracion',
          permiso: 'contabilidad.inicio.ver',
        },
        {
          titulo: VENTANAS_CONTABILIDAD.nomenclatura.titulo,
          ruta: '/contabilidad/nomenclatura',
          icono: ListTree,
          seccion: 'administracion',
          permiso: 'contabilidad.cuentas.ver',
        },
        {
          titulo: VENTANAS_CONTABILIDAD.enlaces.titulo,
          ruta: '/contabilidad/enlaces',
          icono: Link2,
          seccion: 'administracion',
          permiso: 'contabilidad.enlaces.ver',
        },
        {
          titulo: VENTANAS_CONTABILIDAD.partidas.titulo,
          ruta: '/contabilidad/partidas',
          destacada: 1,
          icono: BookText,
          seccion: 'operacion',
          permiso: 'contabilidad.partidas.ver',
        },
        ...ENTRADAS_DE_REPORTES,
        {
          titulo: VENTANAS_CONTABILIDAD.cierre.titulo,
          ruta: '/contabilidad/cierre',
          icono: CalendarCheck,
          seccion: 'operacion',
          permiso: 'contabilidad.periodos.ver',
        },
        {
          titulo: VENTANAS_CONTABILIDAD.impresiones.titulo,
          ruta: '/contabilidad/impresion-de-libros',
          icono: Printer,
          seccion: 'operacion',
          permiso: 'contabilidad.impresiones.ver',
        },
        ...ENTRADAS_DE_ESTADOS,
        // generador: menu
      ],
    },
  ],
};
