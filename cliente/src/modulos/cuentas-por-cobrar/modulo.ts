import { FileClock, ShoppingCart, Wallet } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { CONFIGURACION_DE_VENTAS } from './configuracion-del-modulo';
import { ENTRADAS_DEL_DINERO_GUARDADO, RUTAS_DEL_DINERO_GUARDADO } from './dinero-guardado-del-modulo';
import { CON_CAJA } from './requisitos-de-la-caja';
import { ENTRADAS_DE_BANDEJAS, RUTAS_DE_BANDEJAS } from './rutas-de-bandejas';
import { entradasDeCastigos, rutasDeCastigos } from './castigos-del-modulo';
import { entradasDeIntereses, rutasDeIntereses } from './intereses-del-modulo';
import { entradasDeAplicaciones, rutasDeAplicaciones } from './aplicaciones-del-modulo';
import { entradasDeCobros, rutasDeCobros } from './cobros-del-modulo';
import { ENTRADAS_DE_PAGOS_EN_CAJA, RUTAS_DE_PAGOS_EN_CAJA } from './pagos-en-caja-del-modulo';
import { entradasDeSaldos, rutasDeSaldos } from './saldos-del-modulo';
import { entradasDeReportesDeCartera, rutasDeReportesDeCartera } from './reportes-del-modulo';
import { ENTRADAS_DE_SIN_CARTERA, RUTAS_DE_SIN_CARTERA } from './sin-cartera-del-modulo';
import { entradasDeSaldosIniciales, rutasDeSaldosIniciales } from './saldos-iniciales-del-modulo';
import { ENTRADAS_DE_CAJAS, RUTAS_DE_CAJAS } from './rutas-de-cajas';
import { ENTRADAS_DE_PEDIDOS, RUTAS_DE_PEDIDOS } from './rutas-de-pedidos';
import { ENTRADAS_DE_TURNOS, RUTAS_DE_TURNOS } from './rutas-de-turnos';
import { ENTRADAS_DE_VENTAS, RUTAS_DE_VENTAS } from './rutas-de-ventas';
import { ENTRADAS_DE_REPORTES_DE_VENTAS, RUTAS_DE_REPORTES_DE_VENTAS } from './reportes-de-ventas-del-modulo';
import { NOMBRE_CUENTAS_POR_COBRAR, TITULO_SECCION_DE_CREDITO, VENTANAS_CUENTAS_POR_COBRAR } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Ventas y cobros. Un grupo sin opciones no se muestra. */
export const moduloCuentasPorCobrar: DefinicionModuloCliente = {
  clave: 'cuentas-por-cobrar',
  ...CONFIGURACION_DE_VENTAS,
  avisosGenerales: [
    {
      permiso: 'cuentas-por-cobrar.reportes-de-ventas.ver',
      componente: () => import('./componentes/factura-electronica/AvisoDeAnulacionesPasadas.vue'),
    },
  ],
  rutas: [
    {
      path: '/cuentas-por-cobrar/caja',
      name: 'cuentas-por-cobrar.caja',
      component: () => import('./paginas/CajaDelTurno.vue'),
      meta: { permiso: 'cuentas-por-cobrar.turnos.ver', titulo: VENTANAS_CUENTAS_POR_COBRAR.caja.titulo },
    },
    ...RUTAS_DE_VENTAS,
    ...RUTAS_DE_BANDEJAS,
    ...RUTAS_DE_PEDIDOS,
    ...RUTAS_DE_CAJAS,
    ...RUTAS_DE_TURNOS,
    ...rutasDeCobros,
    ...RUTAS_DEL_DINERO_GUARDADO,
    ...RUTAS_DE_PAGOS_EN_CAJA,
    ...rutasDeAplicaciones,
    ...rutasDeSaldos,
    ...rutasDeCastigos,
    ...rutasDeIntereses,
    ...rutasDeReportesDeCartera,
    ...RUTAS_DE_REPORTES_DE_VENTAS,
    ...RUTAS_DE_SIN_CARTERA,
    ...rutasDeSaldosIniciales,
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
      ordenEnInicio: 300,
      entradas: [
        ...ENTRADAS_DE_VENTAS,
        ...ENTRADAS_DE_BANDEJAS,
        ...ENTRADAS_DE_PEDIDOS,
        ...ENTRADAS_DE_TURNOS,
        ...ENTRADAS_DE_CAJAS,
        {
          titulo: VENTANAS_CUENTAS_POR_COBRAR.caja.titulo,
          ruta: '/cuentas-por-cobrar/caja',
          destacada: 3,
          icono: Wallet,
          seccion: 'operacion',
          permiso: 'cuentas-por-cobrar.turnos.ver',
          ...CON_CAJA,
        },
        ...ENTRADAS_DE_PAGOS_EN_CAJA,
        ...entradasDeCobros,
        ...ENTRADAS_DEL_DINERO_GUARDADO,
        ...entradasDeAplicaciones,
        ...entradasDeSaldos,
        ...entradasDeCastigos,
        ...entradasDeIntereses,
        ...entradasDeSaldosIniciales,
        {
          titulo: VENTANAS_CUENTAS_POR_COBRAR.documentos.titulo,
          ruta: '/cuentas-por-cobrar/documentos',
          destacada: ({ funcionEncendida }) => (funcionEncendida?.('cuentas-por-cobrar.funciones.cartera') ? 2 : false),
          icono: FileClock,
          seccion: 'operacion',
          permiso: 'cuentas-por-cobrar.documentos.ver',
        },
        ...ENTRADAS_DE_REPORTES_DE_VENTAS,
        ...entradasDeReportesDeCartera,
        ...ENTRADAS_DE_SIN_CARTERA,
        // generador: menu
      ],
    },
  ],
};
