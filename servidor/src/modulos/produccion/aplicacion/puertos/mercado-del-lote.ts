import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

export interface PrecioDeVenta {
  articuloId: string;
  precio: string;
  claseFiscal: 'gravada' | 'exenta';
}

/** Lo que hace falta de fuera para repartir un costo por valor de venta. */
export interface MercadoDelLote {
  /** El precio de lo que se vende con uno solo y fijo; ninguno sin el módulo de ventas. */
  preciosDeVentas(operador: Operador, articuloIds: string[]): Promise<PrecioDeVenta[]>;
  /** El porcentaje de IVA que llevan dentro los precios en esa fecha; cero si la empresa no tiene débito. */
  ivaDentroDelPrecio(operador: Operador, fecha: string): Promise<number>;
}
