import {
  BookOpen,
  Calculator,
  ChartColumn,
  FileDown,
  FileText,
  HandCoins,
  ReceiptText,
  Scale,
  ScrollText,
} from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_LIBRO_DE_VENTAS } from './textos';
import { VENTANA_DEL_ISR } from './textos-del-isr';
import { VENTANA_DEL_LIBRO } from './textos-del-libro';
import { Tags } from 'lucide-vue-next';
import { VENTANAS_LIBRO_DE_VENTAS } from './textos';
import { VENTANA_DEL_CUADRE } from './textos-del-cuadre';
import { VENTANA_DE_REPORTES } from './textos-de-reportes';
import { VENTANA_DE_DOCUMENTOS } from './textos-de-documentos';
import { VENTANA_DE_CONSTANCIAS, VENTANA_DE_RETENCIONES } from './textos-de-retenciones';
import { VENTANA_DE_DTE_EMITIDOS } from './textos-de-la-bandeja';
import { TITULO_SECCION_FISCAL_DE_CLIENTE } from './textos-fiscales-de-cliente';
// generador: importaciones

/** Rutas y menú del módulo Libro de ventas. Un grupo sin opciones no se muestra. */
export const moduloLibroDeVentas: DefinicionModuloCliente = {
  clave: 'libro-de-ventas',
  rutas: [
    {
      path: '/libro-de-ventas/documentos',
      name: 'libro-de-ventas.documentos',
      component: () => import('./paginas/ListaDeDocumentos.vue'),
      meta: { permiso: 'libro-de-ventas.documentos.ver', titulo: VENTANA_DE_DOCUMENTOS.titulo },
    },
    {
      path: '/libro-de-ventas/documentos/nuevo',
      name: 'libro-de-ventas.documentos.nuevo',
      component: () => import('./paginas/FormularioDeDocumento.vue'),
      meta: { permiso: 'libro-de-ventas.documentos.crear', titulo: VENTANA_DE_DOCUMENTOS.tituloDelRegistro },
    },
    {
      path: '/libro-de-ventas/documentos/:documentoId',
      name: 'libro-de-ventas.documentos.ficha',
      component: () => import('./paginas/FichaDeDocumento.vue'),
      props: ({ params }) => ({ documentoId: String(params.documentoId) }),
      meta: { permiso: 'libro-de-ventas.documentos.ver', titulo: VENTANA_DE_DOCUMENTOS.ficha },
    },
    {
      path: '/libro-de-ventas/dte-emitidos',
      name: 'libro-de-ventas.dte-emitidos',
      component: () => import('./paginas/BandejaDeDteEmitidos.vue'),
      meta: { permiso: 'libro-de-ventas.documentos.importar', titulo: VENTANA_DE_DTE_EMITIDOS.titulo },
    },
    {
      path: '/libro-de-ventas/conceptos-de-ingreso',
      name: 'libro-de-ventas.conceptos-de-ingreso',
      component: () => import('./paginas/ListaDeConceptosDeIngreso.vue'),
      meta: {
        permiso: 'libro-de-ventas.conceptos-de-ingreso.ver',
        titulo: VENTANAS_LIBRO_DE_VENTAS.conceptosDeIngreso.titulo,
      },
    },
    {
      path: '/libro-de-ventas/cuadre',
      name: 'libro-de-ventas.cuadre',
      component: () => import('./paginas/CuadreConLaSat.vue'),
      meta: { permiso: 'libro-de-ventas.libro.ver', titulo: VENTANA_DEL_CUADRE.titulo },
    },
    {
      path: '/libro-de-ventas/reportes',
      name: 'libro-de-ventas.reportes',
      component: () => import('./paginas/ReportesDeVentas.vue'),
      meta: { permiso: 'libro-de-ventas.reportes.ver', titulo: VENTANA_DE_REPORTES.titulo },
    },
    {
      path: '/libro-de-ventas/retenciones',
      name: 'libro-de-ventas.retenciones',
      component: () => import('./paginas/ListaDeRetenciones.vue'),
      meta: { permiso: 'libro-de-ventas.retenciones.ver', titulo: VENTANA_DE_RETENCIONES.titulo },
    },
    {
      path: '/libro-de-ventas/constancias',
      name: 'libro-de-ventas.constancias',
      component: () => import('./paginas/ListaDeConstancias.vue'),
      meta: { permiso: 'libro-de-ventas.retenciones.ver', titulo: VENTANA_DE_CONSTANCIAS.titulo },
    },
    {
      path: '/libro-de-ventas/libro',
      name: 'libro-de-ventas.libro',
      component: () => import('./paginas/LibroDelPeriodo.vue'),
      meta: { permiso: 'libro-de-ventas.libro.ver', titulo: VENTANA_DEL_LIBRO.titulo },
    },
    {
      path: '/libro-de-ventas/isr-mensual',
      name: 'libro-de-ventas.isr-mensual',
      component: () => import('./paginas/DatosParaElIsrMensual.vue'),
      meta: { permiso: 'libro-de-ventas.libro.ver', titulo: VENTANA_DEL_ISR.titulo },
    },
    // generador: rutas
  ],
  // Los datos fiscales del cliente se editan dentro de Clientes y se guardan con ese formulario.
  secciones: [
    {
      en: 'cliente',
      titulo: TITULO_SECCION_FISCAL_DE_CLIENTE,
      orden: 10,
      formulario: () => import('./componentes/datos-fiscales/SeccionFiscalDeCliente.vue'),
      ficha: () => import('./componentes/datos-fiscales/FichaFiscalDeCliente.vue'),
    },
  ],
  menu: [
    {
      clave: 'libro-de-ventas',
      titulo: NOMBRE_LIBRO_DE_VENTAS,
      icono: ReceiptText,
      ordenEnInicio: 600,
      entradas: [
        {
          titulo: VENTANA_DE_DOCUMENTOS.titulo,
          ruta: '/libro-de-ventas/documentos',
          icono: FileText,
          seccion: 'operacion',
          permiso: 'libro-de-ventas.documentos.ver',
        },
        {
          titulo: VENTANA_DE_DTE_EMITIDOS.titulo,
          ruta: '/libro-de-ventas/dte-emitidos',
          icono: FileDown,
          seccion: 'operacion',
          permiso: 'libro-de-ventas.documentos.importar',
        },
        {
          titulo: VENTANA_DEL_LIBRO.titulo,
          ruta: '/libro-de-ventas/libro',
          destacada: 1,
          icono: BookOpen,
          seccion: 'operacion',
          permiso: 'libro-de-ventas.libro.ver',
        },
        {
          titulo: VENTANA_DEL_ISR.titulo,
          ruta: '/libro-de-ventas/isr-mensual',
          icono: Calculator,
          seccion: 'operacion',
          permiso: 'libro-de-ventas.libro.ver',
        },
        {
          titulo: VENTANAS_LIBRO_DE_VENTAS.conceptosDeIngreso.titulo,
          ruta: '/libro-de-ventas/conceptos-de-ingreso',
          icono: Tags,
          seccion: 'administracion',
          permiso: 'libro-de-ventas.conceptos-de-ingreso.ver',
        },
        {
          titulo: VENTANA_DEL_CUADRE.titulo,
          ruta: '/libro-de-ventas/cuadre',
          icono: Scale,
          seccion: 'reportes',
          permiso: 'libro-de-ventas.libro.ver',
        },
        {
          titulo: VENTANA_DE_REPORTES.titulo,
          ruta: '/libro-de-ventas/reportes',
          icono: ChartColumn,
          seccion: 'reportes',
          permiso: 'libro-de-ventas.reportes.ver',
        },
        {
          titulo: VENTANA_DE_RETENCIONES.titulo,
          ruta: '/libro-de-ventas/retenciones',
          icono: HandCoins,
          seccion: 'operacion',
          permiso: 'libro-de-ventas.retenciones.ver',
        },
        {
          titulo: VENTANA_DE_CONSTANCIAS.titulo,
          ruta: '/libro-de-ventas/constancias',
          icono: ScrollText,
          seccion: 'operacion',
          permiso: 'libro-de-ventas.retenciones.ver',
        },
        // generador: menu
      ],
    },
  ],
};
