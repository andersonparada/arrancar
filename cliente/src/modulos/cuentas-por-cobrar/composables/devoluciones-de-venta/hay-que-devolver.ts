import type { Venta } from '../../servicios/ventas.api';

/** Un servicio no regresa: se rebaja de la venta, con su nota de crédito si hubo factura. */
export const textoDeDevolver = (lineas: readonly { tipo: string }[]): string =>
  lineas.length > 0 && lineas.every(({ tipo }) => tipo === 'servicio') ? 'Rebajar servicios' : 'Devolver mercadería';

/** Queda algo de la venta que devolver o rebajar. */
export const hayQueDevolver = (venta: Pick<Venta, 'neto' | 'total'>): boolean => Number(venta.neto ?? venta.total) > 0;
