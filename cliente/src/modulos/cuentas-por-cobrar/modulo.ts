import { FileClock, ShoppingCart } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { entradasDeCobros, rutasDeCobros } from './cobros-del-modulo';
import { NOMBRE_CUENTAS_POR_COBRAR, TITULO_SECCION_DE_CREDITO, VENTANAS_CUENTAS_POR_COBRAR } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Ventas y cobros. Un grupo sin opciones no se muestra. */
export const moduloCuentasPorCobrar: DefinicionModuloCliente = {
  clave: 'cuentas-por-cobrar',
  rutas: [
    ...rutasDeCobros,
    {
      path: '/cuentas-por-cobrar/documentos',
      name: 'cuentas-por-cobrar.documentos',
      component: () => import('./paginas/DocumentosPorCobrar.vue'),
      meta: { permiso: 'cuentas-por-cobrar.documentos.ver', titulo: VENTANAS_CUENTAS_POR_COBRAR.documentos.titulo },
    },
    {
      path: '/cuentas-por-cobrar/documentos/:documentoId',
      name: 'cuentas-por-cobrar.documentos.ficha',
      component: () => import('./paginas/FichaDelDocumentoPorCobrar.vue'),
      props: ({ params }) => ({ documentoId: String(params.documentoId) }),
      meta: { permiso: 'cuentas-por-cobrar.documentos.ver', titulo: VENTANAS_CUENTAS_POR_COBRAR.documentos.ficha },
    },
    {
      path: '/cuentas-por-cobrar/clientes/:clienteId/estado-de-cuenta',
      name: 'cuentas-por-cobrar.estado-de-cuenta',
      component: () => import('./paginas/EstadoDeCuentaDelCliente.vue'),
      props: ({ params }) => ({ clienteId: String(params.clienteId) }),
      meta: { permiso: 'cuentas-por-cobrar.documentos.ver', titulo: VENTANAS_CUENTAS_POR_COBRAR.estadoDeCuenta.titulo },
    },
    // generador: rutas
  ],
  // Los días y el límite de crédito se ven y cambian dentro de Clientes (formulario y ficha).
  secciones: [
    {
      en: 'cliente',
      titulo: TITULO_SECCION_DE_CREDITO,
      orden: 20,
      formulario: () => import('./componentes/SeccionCondicionesDeCredito.vue'),
      ficha: () => import('./componentes/FichaCondicionesDeCredito.vue'),
    },
  ],
  menu: [
    {
      clave: 'cuentas-por-cobrar',
      titulo: NOMBRE_CUENTAS_POR_COBRAR,
      icono: ShoppingCart,
      entradas: [
        ...entradasDeCobros,
        {
          titulo: VENTANAS_CUENTAS_POR_COBRAR.documentos.titulo,
          ruta: '/cuentas-por-cobrar/documentos',
          icono: FileClock,
          seccion: 'operacion',
          permiso: 'cuentas-por-cobrar.documentos.ver',
        },
        // generador: menu
      ],
    },
  ],
};
