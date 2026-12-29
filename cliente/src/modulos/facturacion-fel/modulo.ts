import { FileCheck2, Plug, ReceiptText } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_FACTURACION_FEL, VENTANAS_FACTURACION_FEL } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Facturación electrónica. Un grupo sin opciones no se muestra. */
export const moduloFacturacionFel: DefinicionModuloCliente = {
  clave: 'facturacion-fel',
  avisosGenerales: [
    { permiso: 'facturacion-fel.solicitudes.ver', componente: () => import('./componentes/AvisoDeFacturas.vue') },
  ],
  rutas: [
    {
      path: '/facturacion-fel/por-certificar',
      name: 'facturacion-fel.por-certificar',
      component: () => import('./paginas/FacturasPorCertificar.vue'),
      meta: { permiso: 'facturacion-fel.solicitudes.ver', titulo: VENTANAS_FACTURACION_FEL.porCertificar.titulo },
    },
    {
      path: '/facturacion-fel/certificador',
      name: 'facturacion-fel.conexiones',
      component: () => import('./paginas/ConexionConElCertificador.vue'),
      meta: { permiso: 'facturacion-fel.conexiones.ver', titulo: VENTANAS_FACTURACION_FEL.conexiones.titulo },
    },
    {
      path: '/facturacion-fel/emisor',
      name: 'facturacion-fel.emisor',
      component: () => import('./paginas/DatosDelEmisor.vue'),
      meta: { permiso: 'facturacion-fel.datos-del-emisor.ver', titulo: VENTANAS_FACTURACION_FEL.emisor.titulo },
    },
    // generador: rutas
  ],
  menu: [
    {
      clave: 'facturacion-fel',
      titulo: NOMBRE_FACTURACION_FEL,
      icono: ReceiptText,
      entradas: [
        {
          titulo: VENTANAS_FACTURACION_FEL.porCertificar.titulo,
          ruta: '/facturacion-fel/por-certificar',
          icono: FileCheck2,
          seccion: 'operacion',
          permiso: 'facturacion-fel.solicitudes.ver',
        },
        {
          titulo: VENTANAS_FACTURACION_FEL.conexiones.titulo,
          ruta: '/facturacion-fel/certificador',
          icono: Plug,
          destacada: 1,
          seccion: 'administracion',
          permiso: 'facturacion-fel.conexiones.ver',
        },
        {
          titulo: VENTANAS_FACTURACION_FEL.emisor.titulo,
          ruta: '/facturacion-fel/emisor',
          icono: ReceiptText,
          seccion: 'administracion',
          permiso: 'facturacion-fel.datos-del-emisor.ver',
        },
        // generador: menu
      ],
    },
  ],
};
