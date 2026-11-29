import { ArrowLeftRight, Calculator, PackageCheck, PackageSearch, Scale, Truck, Warehouse } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { RUTAS_DE_TRASLADOS } from './rutas-de-traslados';

import { entradasDeCierres, rutasDeCierres } from './cierres-del-modulo';
import { NOMBRE_INVENTARIOS } from './textos';
import { ENTRADA_DE_SALDOS_INICIALES, RUTA_DE_SALDOS_INICIALES } from './rutas-de-saldos-iniciales';
import { Ruler } from 'lucide-vue-next';
import { VENTANAS_INVENTARIOS } from './textos';
import { rutasDeAjustes } from './rutas-de-ajustes';
import { Boxes } from 'lucide-vue-next';
import { entradasDeMenuDeDeterioros, rutasDeDeterioros } from './deterioros';
import { Package } from 'lucide-vue-next';
import { entradaDeMenuDeConteos, rutasDeConteos } from './rutas-de-conteos';
// generador: importaciones

/** Rutas y menú del módulo Inventarios. Un grupo sin opciones no se muestra. */
export const moduloInventarios: DefinicionModuloCliente = {
  clave: 'inventarios',
  rutas: [
    {
      path: '/inventarios/unidades',
      name: 'inventarios.unidades',
      component: () => import('./paginas/ListaDeUnidades.vue'),
      meta: { permiso: 'inventarios.unidades.ver', titulo: VENTANAS_INVENTARIOS.unidades.titulo },
    },
    {
      path: '/inventarios/categorias',
      name: 'inventarios.categorias',
      component: () => import('./paginas/ListaDeCategorias.vue'),
      meta: { permiso: 'inventarios.categorias.ver', titulo: VENTANAS_INVENTARIOS.categorias.titulo },
    },
    {
      path: '/inventarios/articulos',
      name: 'inventarios.articulos',
      component: () => import('./paginas/ListaDeArticulos.vue'),
      meta: { permiso: 'inventarios.articulos.ver', titulo: VENTANAS_INVENTARIOS.articulos.titulo },
    },
    {
      path: '/inventarios/articulos/nuevo',
      name: 'inventarios.articulos.nuevo',
      component: () => import('./paginas/FormularioDeArticulo.vue'),
      meta: { permiso: 'inventarios.articulos.crear', titulo: VENTANAS_INVENTARIOS.articulos.nuevo },
    },
    {
      path: '/inventarios/articulos/:articuloId',
      name: 'inventarios.articulos.ficha',
      component: () => import('./paginas/FichaDeArticulo.vue'),
      props: true,
      meta: { permiso: 'inventarios.articulos.ver', titulo: VENTANAS_INVENTARIOS.articulos.titulo },
    },
    {
      path: '/inventarios/articulos/:articuloId/editar',
      name: 'inventarios.articulos.editar',
      component: () => import('./paginas/FormularioDeArticulo.vue'),
      props: true,
      meta: { permiso: 'inventarios.articulos.editar', titulo: VENTANAS_INVENTARIOS.articulos.editar },
    },
    {
      path: '/inventarios/bodegas',
      name: 'inventarios.bodegas',
      component: () => import('./paginas/ListaDeBodegas.vue'),
      meta: { permiso: 'inventarios.bodegas.ver', titulo: VENTANAS_INVENTARIOS.bodegas.titulo },
    },
    {
      path: '/inventarios/bodegas/nuevo',
      name: 'inventarios.bodegas.nuevo',
      component: () => import('./paginas/FormularioDeBodega.vue'),
      meta: { permiso: 'inventarios.bodegas.crear', titulo: VENTANAS_INVENTARIOS.bodegas.nuevo },
    },
    {
      path: '/inventarios/bodegas/:bodegaId',
      name: 'inventarios.bodegas.ficha',
      component: () => import('./paginas/FichaDeBodega.vue'),
      props: true,
      meta: { permiso: 'inventarios.bodegas.ver', titulo: VENTANAS_INVENTARIOS.bodegas.titulo },
    },
    {
      path: '/inventarios/bodegas/:bodegaId/editar',
      name: 'inventarios.bodegas.editar',
      component: () => import('./paginas/FormularioDeBodega.vue'),
      props: true,
      meta: { permiso: 'inventarios.bodegas.editar', titulo: VENTANAS_INVENTARIOS.bodegas.editar },
    },
    {
      path: '/inventarios/existencias',
      name: 'inventarios.existencias',
      component: () => import('./paginas/ListaDeExistencias.vue'),
      meta: { permiso: 'inventarios.existencias.ver', titulo: VENTANAS_INVENTARIOS.existencias.titulo },
    },
    {
      path: '/inventarios/existencias/:articuloId',
      name: 'inventarios.existencias.kardex',
      component: () => import('./paginas/KardexDeArticulo.vue'),
      props: true,
      meta: { permiso: 'inventarios.existencias.ver', titulo: VENTANAS_INVENTARIOS.existencias.titulo },
    },
    {
      path: '/inventarios/movimientos',
      name: 'inventarios.movimientos',
      component: () => import('./paginas/ListaDeMovimientos.vue'),
      meta: { permiso: 'inventarios.existencias.ver', titulo: VENTANAS_INVENTARIOS.movimientos.titulo },
    },
    {
      path: '/inventarios/movimientos/entrada',
      name: 'inventarios.movimientos.entrada',
      component: () => import('./paginas/FormularioDeEntrada.vue'),
      meta: { permiso: 'inventarios.entradas.crear', titulo: VENTANAS_INVENTARIOS.entrada.titulo },
    },
    {
      path: '/inventarios/movimientos/salida',
      name: 'inventarios.movimientos.salida',
      component: () => import('./paginas/FormularioDeSalida.vue'),
      meta: { permiso: 'inventarios.salidas.crear', titulo: VENTANAS_INVENTARIOS.salida.titulo },
    },
    {
      path: '/inventarios/movimientos/costo-adicional',
      name: 'inventarios.movimientos.costo-adicional',
      component: () => import('./paginas/FormularioDeCostoAdicional.vue'),
      meta: { permiso: 'inventarios.costos-adicionales.crear', titulo: VENTANAS_INVENTARIOS.costoAdicional.titulo },
    },
    {
      path: '/inventarios/movimientos/:documentoId',
      name: 'inventarios.movimientos.ficha',
      component: () => import('./paginas/FichaDeMovimiento.vue'),
      props: true,
      meta: { permiso: 'inventarios.existencias.ver', titulo: VENTANAS_INVENTARIOS.movimientos.titulo },
    },
    {
      path: '/inventarios/politica-de-costeo',
      name: 'inventarios.politica-de-costeo',
      component: () => import('./paginas/PoliticaDeCosteo.vue'),
      meta: { permiso: 'inventarios.metodo-de-costeo.ver', titulo: VENTANAS_INVENTARIOS.politicaDeCosteo.titulo },
    },
    {
      path: '/inventarios/por-recibir',
      name: 'inventarios.por-recibir',
      component: () => import('./paginas/PorRecibir.vue'),
      meta: { permiso: 'inventarios.recepciones.ver', titulo: VENTANAS_INVENTARIOS.porRecibir.titulo },
    },
    ...RUTAS_DE_TRASLADOS,

    RUTA_DE_SALDOS_INICIALES,

    ...rutasDeCierres,
    ...rutasDeAjustes,

    ...rutasDeConteos,

    ...rutasDeDeterioros,
    // generador: rutas
  ],
  menu: [
    {
      clave: 'inventarios',
      titulo: NOMBRE_INVENTARIOS,
      icono: Warehouse,
      entradas: [
        {
          titulo: VENTANAS_INVENTARIOS.unidades.titulo,
          ruta: '/inventarios/unidades',
          icono: Ruler,
          seccion: 'administracion',
          permiso: 'inventarios.unidades.ver',
        },
        {
          titulo: VENTANAS_INVENTARIOS.categorias.titulo,
          ruta: '/inventarios/categorias',
          icono: Boxes,
          seccion: 'administracion',
          permiso: 'inventarios.categorias.ver',
        },
        {
          titulo: VENTANAS_INVENTARIOS.articulos.titulo,
          ruta: '/inventarios/articulos',
          icono: Package,
          seccion: 'administracion',
          permiso: 'inventarios.articulos.ver',
        },
        {
          titulo: VENTANAS_INVENTARIOS.bodegas.titulo,
          ruta: '/inventarios/bodegas',
          icono: Warehouse,
          seccion: 'administracion',
          permiso: 'inventarios.bodegas.ver',
        },
        {
          titulo: VENTANAS_INVENTARIOS.existencias.titulo,
          ruta: '/inventarios/existencias',
          icono: PackageSearch,
          seccion: 'operacion',
          permiso: 'inventarios.existencias.ver',
        },
        {
          titulo: VENTANAS_INVENTARIOS.movimientos.titulo,
          ruta: '/inventarios/movimientos',
          icono: ArrowLeftRight,
          seccion: 'operacion',
          permiso: 'inventarios.existencias.ver',
        },
        {
          titulo: VENTANAS_INVENTARIOS.ajustes.titulo,
          ruta: '/inventarios/ajustes',
          icono: Scale,
          seccion: 'operacion',
          permiso: 'inventarios.ajustes.ver',
        },
        {
          titulo: VENTANAS_INVENTARIOS.politicaDeCosteo.titulo,
          ruta: '/inventarios/politica-de-costeo',
          icono: Calculator,
          seccion: 'administracion',
          permiso: 'inventarios.metodo-de-costeo.ver',
        },
        {
          titulo: VENTANAS_INVENTARIOS.porRecibir.titulo,
          ruta: '/inventarios/por-recibir',
          icono: PackageCheck,
          seccion: 'operacion',
          permiso: 'inventarios.recepciones.ver',
        },
        {
          titulo: VENTANAS_INVENTARIOS.traslados.titulo,
          ruta: '/inventarios/traslados',
          icono: Truck,
          seccion: 'operacion',
          permiso: 'inventarios.existencias.ver',
        },

        ENTRADA_DE_SALDOS_INICIALES,

        ...entradasDeCierres,

        entradaDeMenuDeConteos,

        ...entradasDeMenuDeDeterioros,
        // generador: menu
      ],
    },
  ],
};
