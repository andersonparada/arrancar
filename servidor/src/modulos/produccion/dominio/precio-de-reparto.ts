import { dividir } from './decimales.js';

/** El precio (millonésimas) sin el IVA que lleva dentro; la tasa va en porcentaje. */
export const precioSinIva = (precio: bigint, tasa: number): bigint =>
  dividir(precio * 10_000n, 10_000n + BigInt(Math.round(tasa * 100)));

/** El peso de un producto al repartir: su cantidad en la unidad base (diezmilésimas) por su precio, en centavos. */
export const valorDeReparto = (cantidadBase: bigint, precio: bigint): bigint =>
  dividir(cantidadBase * precio, 100_000_000n);
