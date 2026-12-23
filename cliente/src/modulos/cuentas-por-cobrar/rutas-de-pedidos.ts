import { PackageCheck } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_DE_PEDIDOS as textos } from './textos-de-pedidos';

const PERMISO = 'cuentas-por-cobrar.ventas.crear';
const deLaVenta = ({ params }: { params: Record<string, unknown> }) => ({ ventaId: String(params.ventaId) });

/** Pedidos por entregar, su entrega y los recibos de una venta. */
export const RUTAS_DE_PEDIDOS: RouteRecordRaw[] = [
  {
    path: '/ventas-y-cobros/pedidos',
    name: 'cuentas-por-cobrar.pedidos',
    component: () => import('./paginas/PedidosPorEntregar.vue'),
    meta: { permiso: PERMISO, titulo: textos.titulo },
  },
  {
    path: '/ventas-y-cobros/ventas/:ventaId/entregar',
    name: 'cuentas-por-cobrar.venta.entregar',
    component: () => import('./paginas/EntregarPedido.vue'),
    props: deLaVenta,
    meta: { permiso: PERMISO, titulo: textos.entregar },
  },
  {
    path: '/ventas-y-cobros/ventas/:ventaId/recibos',
    name: 'cuentas-por-cobrar.venta.recibos',
    component: () => import('./paginas/RecibosDeVenta.vue'),
    props: deLaVenta,
    meta: { permiso: 'cuentas-por-cobrar.ventas.ver', titulo: textos.recibos },
  },
];

export const ENTRADAS_DE_PEDIDOS: EntradaMenu[] = [
  {
    titulo: textos.titulo,
    ruta: '/ventas-y-cobros/pedidos',
    icono: PackageCheck,
    seccion: 'operacion',
    permiso: PERMISO,
  },
];
