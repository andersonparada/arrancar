import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { MontoDeUnaMoneda } from './seleccion-de-cheques-caducos';

/** «Q 100.00 · US$ 50.00»: lo de cada moneda en la suya, para que nunca se confunda con una suma. */
export const textoPorMoneda = (montos: MontoDeUnaMoneda[]): string =>
  montos.map(({ moneda, monto }) => formatearMonto(monto, moneda)).join(' · ');
