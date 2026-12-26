import { Banknote, ClipboardCheck, FileClock, FileMinus, HandCoins, Inbox, Receipt, Scale } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_CUENTAS_POR_PAGAR, TITULO_SECCION_DE_PAGO, VENTANAS_CUENTAS_POR_PAGAR } from './textos';
import { formasDisponibles } from './composables/pagos/opciones-del-pago';
import { entradasDePlazos, rutasDePlazos } from './plazos-del-modulo';
import { entradasDeAvisos, rutasDeAvisos } from './avisos-del-modulo';
import { entradasDeReportes, rutasDeReportes } from './reportes-del-modulo';
import { entradasDeRetiros, rutasDeRetiros } from './retiros-del-modulo';
import { entradasDeChequesAnulados, rutasDeChequesAnulados } from './cheques-anulados-del-modulo';
// generador: importaciones

/** Rutas y menú del módulo Cuentas por pagar. Un grupo sin opciones no se muestra. */
export const moduloCuentasPorPagar: DefinicionModuloCliente = {
  clave: 'cuentas-por-pagar',
  rutas: [
    {
      path: '/cuentas-por-pagar/bandeja',
      name: 'cuentas-por-pagar.bandeja',
      component: () => import('./paginas/BandejaDeCuentasPorPagar.vue'),
      meta: { permiso: 'cuentas-por-pagar.documentos.ver', titulo: VENTANAS_CUENTAS_POR_PAGAR.bandeja.titulo },
    },
    {
      path: '/cuentas-por-pagar/documentos',
      name: 'cuentas-por-pagar.documentos',
      component: () => import('./paginas/DocumentosPorPagar.vue'),
      meta: { permiso: 'cuentas-por-pagar.documentos.ver', titulo: VENTANAS_CUENTAS_POR_PAGAR.documentos.titulo },
    },
    {
      path: '/cuentas-por-pagar/documentos/:documentoId',
      name: 'cuentas-por-pagar.documentos.ficha',
      component: () => import('./paginas/FichaDelDocumentoPorPagar.vue'),
      props: ({ params }) => ({ documentoId: String(params.documentoId) }),
      meta: { permiso: 'cuentas-por-pagar.documentos.ver', titulo: VENTANAS_CUENTAS_POR_PAGAR.documentos.ficha },
    },
    {
      path: '/cuentas-por-pagar/notas-de-credito',
      name: 'cuentas-por-pagar.notas-de-credito',
      component: () => import('./paginas/NotasDeCredito.vue'),
      meta: { permiso: 'cuentas-por-pagar.documentos.ver', titulo: VENTANAS_CUENTAS_POR_PAGAR.notasDeCredito.titulo },
    },
    {
      path: '/cuentas-por-pagar/saldos-iniciales',
      name: 'cuentas-por-pagar.saldos-iniciales',
      component: () => import('./paginas/SaldosIniciales.vue'),
      meta: {
        permiso: 'cuentas-por-pagar.saldos-iniciales.ver',
        titulo: VENTANAS_CUENTAS_POR_PAGAR.saldosIniciales.titulo,
      },
    },
    {
      path: '/cuentas-por-pagar/contrasenas',
      name: 'cuentas-por-pagar.contrasenas',
      component: () => import('./paginas/ListaDeContrasenas.vue'),
      meta: { permiso: 'cuentas-por-pagar.contrasenas.ver', titulo: VENTANAS_CUENTAS_POR_PAGAR.contrasenas.titulo },
    },
    {
      path: '/cuentas-por-pagar/contrasenas/nueva',
      name: 'cuentas-por-pagar.contrasenas.nueva',
      component: () => import('./paginas/NuevaContrasena.vue'),
      meta: { permiso: 'cuentas-por-pagar.contrasenas.crear', titulo: VENTANAS_CUENTAS_POR_PAGAR.contrasenas.nueva },
    },
    {
      path: '/cuentas-por-pagar/contrasenas/:id',
      name: 'cuentas-por-pagar.contrasenas.ficha',
      component: () => import('./paginas/FichaDeContrasena.vue'),
      props: ({ params }) => ({ id: String(params.id) }),
      meta: { permiso: 'cuentas-por-pagar.contrasenas.ver', titulo: VENTANAS_CUENTAS_POR_PAGAR.contrasenas.ficha },
    },
    {
      path: '/cuentas-por-pagar/contrasenas/:id/imprimir',
      name: 'cuentas-por-pagar.contrasenas.imprimir',
      component: () => import('./paginas/ImpresionDeContrasena.vue'),
      props: ({ params }) => ({ id: String(params.id) }),
      meta: { permiso: 'cuentas-por-pagar.contrasenas.ver', titulo: VENTANAS_CUENTAS_POR_PAGAR.contrasenas.imprimir },
    },
    {
      path: '/cuentas-por-pagar/pagos/nuevo',
      name: 'cuentas-por-pagar.pagos.nuevo',
      component: () => import('./paginas/NuevoPago.vue'),
      meta: { permiso: 'cuentas-por-pagar.pagos.ver', titulo: VENTANAS_CUENTAS_POR_PAGAR.pagos.nuevo },
    },
    {
      path: '/cuentas-por-pagar/pagos',
      name: 'cuentas-por-pagar.pagos',
      component: () => import('./paginas/ListaDePagos.vue'),
      meta: { permiso: 'cuentas-por-pagar.pagos.ver', titulo: VENTANAS_CUENTAS_POR_PAGAR.pagos.titulo },
    },
    {
      path: '/cuentas-por-pagar/pagos/:id',
      name: 'cuentas-por-pagar.pagos.ficha',
      component: () => import('./paginas/FichaDePago.vue'),
      props: ({ params }) => ({ id: String(params.id) }),
      meta: { permiso: 'cuentas-por-pagar.pagos.ver', titulo: VENTANAS_CUENTAS_POR_PAGAR.pagos.ficha },
    },
    {
      path: '/cuentas-por-pagar/pagos/:id/comprobante',
      name: 'cuentas-por-pagar.pagos.comprobante',
      component: () => import('./paginas/ComprobanteDePago.vue'),
      props: ({ params }) => ({ id: String(params.id) }),
      meta: { permiso: 'cuentas-por-pagar.pagos.ver', titulo: VENTANAS_CUENTAS_POR_PAGAR.pagos.comprobante },
    },
    {
      path: '/cuentas-por-pagar/reintegros/:id/recibo',
      name: 'cuentas-por-pagar.reintegros.recibo',
      component: () => import('./paginas/ReciboDeReintegro.vue'),
      props: ({ params }) => ({ id: String(params.id) }),
      meta: { permiso: 'cuentas-por-pagar.documentos.ver', titulo: VENTANAS_CUENTAS_POR_PAGAR.notasDeCredito.recibo },
    },
    ...rutasDeAvisos,
    ...rutasDePlazos,
    ...rutasDeRetiros,
    ...rutasDeChequesAnulados,
    ...rutasDeReportes,
    // generador: rutas
  ],
  // Los días de crédito se editan dentro de Proveedores y se guardan con su formulario.
  secciones: [
    {
      en: 'proveedor',
      titulo: TITULO_SECCION_DE_PAGO,
      orden: 20,
      formulario: () => import('./componentes/SeccionCondicionesDePago.vue'),
      ficha: () => import('./componentes/FichaCondicionesDePago.vue'),
    },
  ],
  menu: [
    {
      clave: 'cuentas-por-pagar',
      titulo: NOMBRE_CUENTAS_POR_PAGAR,
      icono: HandCoins,
      ordenEnInicio: 700,
      entradas: [
        {
          titulo: VENTANAS_CUENTAS_POR_PAGAR.bandeja.titulo,
          ruta: '/cuentas-por-pagar/bandeja',
          icono: Inbox,
          seccion: 'operacion',
          permiso: 'cuentas-por-pagar.documentos.ver',
        },
        {
          titulo: VENTANAS_CUENTAS_POR_PAGAR.documentos.titulo,
          ruta: '/cuentas-por-pagar/documentos',
          destacada: 1,
          icono: FileClock,
          seccion: 'operacion',
          permiso: 'cuentas-por-pagar.documentos.ver',
        },
        {
          titulo: VENTANAS_CUENTAS_POR_PAGAR.notasDeCredito.titulo,
          ruta: '/cuentas-por-pagar/notas-de-credito',
          icono: FileMinus,
          seccion: 'operacion',
          permiso: 'cuentas-por-pagar.documentos.ver',
        },
        {
          titulo: VENTANAS_CUENTAS_POR_PAGAR.contrasenas.titulo,
          ruta: '/cuentas-por-pagar/contrasenas',
          icono: ClipboardCheck,
          seccion: 'operacion',
          permiso: 'cuentas-por-pagar.contrasenas.ver',
        },
        {
          titulo: VENTANAS_CUENTAS_POR_PAGAR.saldosIniciales.titulo,
          ruta: '/cuentas-por-pagar/saldos-iniciales',
          icono: Scale,
          seccion: 'administracion',
          permiso: 'cuentas-por-pagar.saldos-iniciales.ver',
        },
        {
          titulo: VENTANAS_CUENTAS_POR_PAGAR.pagos.titulo,
          ruta: '/cuentas-por-pagar/pagos',
          icono: Receipt,
          seccion: 'operacion',
          permiso: 'cuentas-por-pagar.pagos.ver',
        },
        {
          titulo: VENTANAS_CUENTAS_POR_PAGAR.pagos.nuevo,
          ruta: '/cuentas-por-pagar/pagos/nuevo',
          icono: Banknote,
          seccion: 'operacion',
          permiso: 'cuentas-por-pagar.pagos.ver',
          // Sin ninguna forma de pagar la opción no lleva a nada; por enlace, la pantalla explica por qué.
          disponible: ({ puede }) => formasDisponibles(puede, null).length > 0,
        },
        ...entradasDeAvisos,
        ...entradasDePlazos,
        ...entradasDeRetiros,
        ...entradasDeChequesAnulados,
        ...entradasDeReportes,
        // R12 (constancias pendientes) vive en el menú de Libro de compras; aquí no se repite.
        // generador: menu
      ],
    },
  ],
};
