import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { enDiezmilesimas } from './reparto-de-combo.js';
import { VentaInvalida } from './errores-de-ventas.js';

const CANTIDAD_VALIDA = /^\d{1,10}(\.\d{1,4})?$/;
const PORCENTAJE_VALIDO = /^\d{1,3}(\.\d{1,2})?$/;
const MONTO_VALIDO = /^\d{1,12}(\.\d{1,2})?$/;

/** Una cantidad positiva con hasta cuatro decimales, en diezmilésimas. */
export function cantidadEnDiezmilesimas(cantidad: string): number {
  if (!CANTIDAD_VALIDA.test(cantidad.trim()))
    throw new VentaInvalida('La cantidad es un número con hasta 4 decimales.');
  const diezmilesimas = enDiezmilesimas(cantidad.trim());
  if (diezmilesimas <= 0) throw new VentaInvalida('La cantidad debe ser mayor que cero.');
  return diezmilesimas;
}

/** Un monto de dinero con hasta dos decimales, en centavos. */
export function montoEnCentavos(monto: string, campo: string): number {
  if (!MONTO_VALIDO.test(monto.trim())) throw new VentaInvalida(`"${campo}" es un monto con hasta 2 decimales.`);
  return aCentavos(monto.trim());
}

/** Un porcentaje de 0 a 100 con hasta dos decimales, en centésimas de punto (12.5 % = 1250). */
export function porcentajeEnCentesimas(porcentaje: string): number {
  if (!PORCENTAJE_VALIDO.test(porcentaje.trim())) throw new VentaInvalida('El porcentaje lleva hasta 2 decimales.');
  const [enteros = '0', decimales = ''] = porcentaje.trim().split('.');
  const centesimas = Number(enteros) * 100 + Number(decimales.padEnd(2, '0'));
  if (centesimas > 10_000) throw new VentaInvalida('El porcentaje no puede pasar de 100.');
  return centesimas;
}

/** `cantidad × precio` en centavos, redondeado a medio centavo hacia arriba, sin pasar por punto flotante. */
export function importeBruto(precioEnCentavos: number, cantidadEnDiez: number): number {
  return Number((BigInt(precioEnCentavos) * BigInt(cantidadEnDiez) + 5000n) / 10_000n);
}

/** El porcentaje (en centésimas) de un importe, redondeado a medio centavo hacia arriba. */
export function porcentajeDe(brutoEnCentavos: number, centesimas: number): number {
  return Number((BigInt(brutoEnCentavos) * BigInt(centesimas) + 5000n) / 10_000n);
}

/** Si `descuento` pasa del porcentaje dado (en centésimas) del bruto; compara con enteros, sin dividir. */
export function pasaDelPorcentaje(descuentoEnCentavos: number, brutoEnCentavos: number, centesimas: number): boolean {
  return BigInt(descuentoEnCentavos) * 10_000n > BigInt(brutoEnCentavos) * BigInt(centesimas);
}

/** Multiplica dos cantidades en diezmilésimas y devuelve diezmilésimas, redondeando hacia arriba el medio. */
export function multiplicarCantidades(a: number, b: number): number {
  return Number((BigInt(a) * BigInt(b) + 5000n) / 10_000n);
}

/** Diezmilésimas → texto con los decimales que haga falta (`"1.5"`, `"2"`), listo para la base. */
export function cantidadComoTexto(diezmilesimas: number): string {
  const enteros = Math.trunc(diezmilesimas / 10_000);
  const decimales = String(diezmilesimas % 10_000)
    .padStart(4, '0')
    .replace(/0+$/, '');
  return decimales ? `${enteros}.${decimales}` : String(enteros);
}
