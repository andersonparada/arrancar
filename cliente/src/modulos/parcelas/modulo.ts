import { CalendarClock, FileSignature, LandPlot, Map as IconoDePlano, MapPinned, Shapes } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_PARCELAS } from './textos';
import { VENTANAS_PARCELAS } from './textos';
import { ENTRADAS_DE_REPORTES, RUTAS_DE_REPORTES } from './reportes-del-modulo';
// generador: importaciones

/** Rutas y menú del módulo Parcelas. Un grupo sin opciones no se muestra. */
export const moduloParcelas: DefinicionModuloCliente = {
  clave: 'parcelas',
  rutas: [
    {
      path: '/parcelas/tipos-de-parcela',
      name: 'parcelas.tipos-de-parcela',
      component: () => import('./paginas/ListaDeTiposDeParcela.vue'),
      meta: { permiso: 'parcelas.tipos-de-parcela.ver', titulo: VENTANAS_PARCELAS.tiposDeParcela.titulo },
    },
    {
      path: '/parcelas/parcelas',
      name: 'parcelas.parcelas',
      component: () => import('./paginas/ListaDeParcelas.vue'),
      meta: { permiso: 'parcelas.parcelas.ver', titulo: VENTANAS_PARCELAS.parcelas.titulo },
    },
    {
      path: '/parcelas/parcelas/nueva',
      name: 'parcelas.parcelas.nueva',
      component: () => import('./paginas/FormularioDeParcela.vue'),
      meta: { permiso: 'parcelas.parcelas.crear', titulo: VENTANAS_PARCELAS.parcelas.nuevo },
    },
    {
      path: '/parcelas/parcelas/:parcelaId',
      name: 'parcelas.parcelas.ficha',
      component: () => import('./paginas/FichaDeParcela.vue'),
      props: true,
      meta: { permiso: 'parcelas.parcelas.ver', titulo: VENTANAS_PARCELAS.parcelas.titulo },
    },
    {
      path: '/parcelas/parcelas/:parcelaId/editar',
      name: 'parcelas.parcelas.editar',
      component: () => import('./paginas/FormularioDeParcela.vue'),
      props: true,
      meta: { permiso: 'parcelas.parcelas.editar', titulo: VENTANAS_PARCELAS.parcelas.editar },
    },
    {
      path: '/parcelas/parcelas/:parcelaId/caminar',
      name: 'parcelas.parcelas.caminar',
      component: () => import('./paginas/CaminarParcela.vue'),
      props: true,
      meta: { permiso: 'parcelas.dibujos.crear', titulo: 'Caminar el terreno' },
    },
    {
      path: '/parcelas/parcelas/:parcelaId/dibujo-desde-kml',
      name: 'parcelas.parcelas.kml',
      component: () => import('./paginas/DibujoDesdeKml.vue'),
      props: true,
      meta: { permiso: 'parcelas.dibujos.crear', titulo: 'Dibujo desde un archivo KML' },
    },
    {
      path: '/parcelas/parcelas/:parcelaId/dibujo-desde-coordenadas',
      name: 'parcelas.parcelas.coordenadas',
      component: () => import('./paginas/DibujoDesdeCoordenadas.vue'),
      props: true,
      meta: { permiso: 'parcelas.dibujos.crear', titulo: 'Dibujo desde coordenadas' },
    },
    {
      path: '/parcelas/plano',
      name: 'parcelas.plano',
      component: () => import('./paginas/PlanoDeLaFinca.vue'),
      meta: { permiso: 'parcelas.parcelas.ver', titulo: VENTANAS_PARCELAS.plano.titulo },
    },
    {
      path: '/parcelas/contratos',
      name: 'parcelas.contratos',
      component: () => import('./paginas/ListaDeContratos.vue'),
      meta: { permiso: 'parcelas.contratos.ver', titulo: VENTANAS_PARCELAS.contratos.titulo },
    },
    {
      path: '/parcelas/contratos/nuevo',
      name: 'parcelas.contratos.nuevo',
      component: () => import('./paginas/FormularioDeContrato.vue'),
      meta: { permiso: 'parcelas.contratos.crear', titulo: VENTANAS_PARCELAS.contratos.nuevo },
    },
    {
      path: '/parcelas/contratos/:contratoId',
      name: 'parcelas.contratos.ficha',
      component: () => import('./paginas/FichaDeContrato.vue'),
      props: true,
      meta: { permiso: 'parcelas.contratos.ver', titulo: VENTANAS_PARCELAS.contratos.titulo },
    },
    {
      path: '/parcelas/contratos/:contratoId/editar',
      name: 'parcelas.contratos.editar',
      component: () => import('./paginas/FormularioDeContrato.vue'),
      props: true,
      meta: { permiso: 'parcelas.contratos.editar', titulo: VENTANAS_PARCELAS.contratos.editar },
    },
    {
      path: '/parcelas/rentas',
      name: 'parcelas.rentas',
      component: () => import('./paginas/ListaDeRentas.vue'),
      meta: { permiso: 'parcelas.rentas.ver', titulo: VENTANAS_PARCELAS.rentas.titulo },
    },
    ...RUTAS_DE_REPORTES,
    // generador: rutas
  ],
  menu: [
    {
      clave: 'parcelas',
      titulo: NOMBRE_PARCELAS,
      icono: LandPlot,
      entradas: [
        {
          titulo: VENTANAS_PARCELAS.parcelas.titulo,
          ruta: '/parcelas/parcelas',
          destacada: 1,
          icono: MapPinned,
          seccion: 'administracion',
          permiso: 'parcelas.parcelas.ver',
        },
        {
          titulo: VENTANAS_PARCELAS.plano.titulo,
          ruta: '/parcelas/plano',
          icono: IconoDePlano,
          seccion: 'administracion',
          permiso: 'parcelas.parcelas.ver',
        },
        {
          titulo: VENTANAS_PARCELAS.tiposDeParcela.titulo,
          ruta: '/parcelas/tipos-de-parcela',
          icono: Shapes,
          seccion: 'administracion',
          permiso: 'parcelas.tipos-de-parcela.ver',
        },
        {
          titulo: VENTANAS_PARCELAS.contratos.titulo,
          ruta: '/parcelas/contratos',
          icono: FileSignature,
          seccion: 'administracion',
          permiso: 'parcelas.contratos.ver',
        },
        {
          titulo: VENTANAS_PARCELAS.rentas.titulo,
          ruta: '/parcelas/rentas',
          icono: CalendarClock,
          seccion: 'operacion',
          permiso: 'parcelas.rentas.ver',
        },
        ...ENTRADAS_DE_REPORTES,
        // generador: menu
      ],
    },
  ],
};
