/** Las cuentas de una línea en centavos y diezmilésimas, sin Vue: iguales a las del servidor, sin punto flotante. */
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { TipoDeDescuento } from '../servicios/ventas.api';

export interface DescuentoEnEdicion {
  tipo: TipoDeDescuento;
  valor: string;
}

const FORMATO_DE_PORCENTAJE = /^\d{1,3}(\.\d{1,2})?$/;

/** `precio × cantidad` en centavos, con el medio centavo hacia arriba y sin punto flotante. */
export function importeBruto(precioEnCentavos: number, cantidadEnDiez: number): number {
  return Number((BigInt(precioEnCentavos) * BigInt(cantidadEnDiez) + 5000n) / 10_000n);
}

export function porcentajeEnCentesimas(texto: string): number | null {
  const limpio = sinMiles(texto).trim();
  if (!FORMATO_DE_PORCENTAJE.test(limpio)) return null;
  const [enteros = '0', decimales = ''] = limpio.split('.');
  const centesimas = Number(enteros) * 100 + Number(decimales.padEnd(2, '0'));
  return centesimas <= 10_000 ? centesimas : null;
}

const porcentajeDe = (bruto: number, centesimas: number): number =>
  Number((BigInt(bruto) * BigInt(centesimas) + 5000n) / 10_000n);

/** El descuento en centavos sobre un importe; cero si no lo hay o lo escrito no es válido. */
export function descuentoSobre(bruto: number, descuento: DescuentoEnEdicion | null): number {
  if (!descuento) return 0;
  if (descuento.tipo === 'monto') return aCentavos(descuento.valor) ?? 0;
  const centesimas = porcentajeEnCentesimas(descuento.valor);
  return centesimas === null ? 0 : porcentajeDe(bruto, centesimas);
}

/**
 * La misma fórmula del servidor, en enteros y sin acercarse de centavo en centavo: pasado 2^53 eso no termina y congela
 * la pestaña.
 */
function brutoConPorcentaje(monto: number, centesimas: number): number {
  const queda = BigInt(10_000 - centesimas);
  const dividido = (BigInt(monto) * 10_000n) / queda;
  const primero = (BigInt(monto) * 10_000n - 5000n) / queda + 1n;
  return Number(dividido > primero ? dividido : primero);
}

/** El importe antes del descuento con el que, ya descontado, se cobra exactamente lo pedido. */
export function brutoParaCobrar(monto: number, descuento: DescuentoEnEdicion | null): number {
  if (!descuento) return monto;
  if (descuento.tipo === 'monto') return monto + descuentoSobre(monto, descuento);
  const centesimas = porcentajeEnCentesimas(descuento.valor);
  if (centesimas === null || centesimas >= 10_000) return monto;
  return brutoConPorcentaje(monto, centesimas);
}

/** La cantidad, en diezmilésimas, más cercana a lo que compra el importe; el medio, hacia arriba. */
export const cantidadQueCompra = (bruto: number, precio: number): number =>
  Number((BigInt(bruto) * 20_000n + BigInt(precio)) / (BigInt(precio) * 2n));
