import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiVentas, type PedidoPendiente } from '../../servicios/ventas.api';

export const usarPedidos = () =>
  usarCarga<PedidoPendiente[]>(() => apiVentas.pedidos(), [], 'No se pudieron traer los pedidos.');
