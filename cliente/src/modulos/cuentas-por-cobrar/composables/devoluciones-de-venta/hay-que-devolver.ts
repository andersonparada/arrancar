import type { Venta } from '../../servicios/ventas.api';

/** Queda algo sin devolver y no todo fue servicio: un servicio no vuelve. */
export const hayQueDevolver = (venta: Pick<Venta, 'neto' | 'total' | 'lineas'>): boolean =>
  Number(venta.neto ?? venta.total) > 0 && venta.lineas.some((linea) => linea.tipo !== 'servicio');
