import { FileClock } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_CUENTAS_POR_COBRAR } from './textos';

/** El ajuste de lo vendido que no llegó a tener factura: solo donde se factura desde la venta. */
const CON_CERTIFICADOR = {
  permiso: 'cuentas-por-cobrar.ventas-sin-factura.confirmar',
  requiereModulo: ['facturacion-fel', 'libro-de-ventas'],
};

export const RUTA_DE_VENTAS_SIN_FACTURA: RouteRecordRaw = {
  path: '/ventas-y-cobros/ventas-sin-factura',
  name: 'cuentas-por-cobrar.ventas-sin-factura',
  component: () => import('./paginas/VentasSinFactura.vue'),
  meta: { ...CON_CERTIFICADOR, titulo: VENTANAS_CUENTAS_POR_COBRAR.ventasSinFactura.titulo },
};

export const ENTRADA_DE_VENTAS_SIN_FACTURA: EntradaMenu = {
  titulo: VENTANAS_CUENTAS_POR_COBRAR.ventasSinFactura.titulo,
  ruta: '/ventas-y-cobros/ventas-sin-factura',
  icono: FileClock,
  seccion: 'operacion',
  ...CON_CERTIFICADOR,
};
