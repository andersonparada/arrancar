import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { PedidoPendiente } from '../../servicios/ventas.api';
import { NOMBRES_DE_CONDICION } from './condicion-de-venta';

/** Lo que se ve de cada pedido en la lista. */
export function detallesDelPedido({ fecha, total, anticipado, condicion }: PedidoPendiente): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Fecha', valor: formatearFecha(fecha) },
    { etiqueta: 'Cómo paga', valor: NOMBRES_DE_CONDICION[condicion] },
    { etiqueta: 'Total', valor: formatearMonto(total) },
    { etiqueta: 'Anticipo', valor: formatearMonto(anticipado) },
  ];
}
