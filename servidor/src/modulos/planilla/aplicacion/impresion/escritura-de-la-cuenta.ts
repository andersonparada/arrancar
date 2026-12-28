import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { montoParaElPdf } from '../../../core/impresion/pdf/monto-del-pdf.js';
import { aEscalado, dividirRedondeando } from '../../dominio/formula/escala.js';
import type { LineaImprimible } from '../dto/impresion.dto.js';

/** Cómo se escriben las cantidades, las unidades y las cuentas de un renglón del recibo de pago. */
export interface Explicacion {
  detalle: string;
  nota?: string;
}

export interface LineaConCantidad extends LineaImprimible {
  cantidad: string;
}

/** `110.0000` se lee `110.00`; los demás decimales se conservan. */
export const sinCerosDeSobra = (cifra: string): string => cifra.replace(/(\.\d\d)00$/, '$1');

/** `5.00` se lee `5`; `0.50` se queda como está. */
export const cantidadEscrita = (cifra: string): string => sinCerosDeSobra(cifra).replace(/\.00$/, '');

/** Cantidad por precio, en centavos redondeados; `null` si alguno no es un número de hasta cuatro decimales. */
export function centavosDeLaCuenta(cantidad: string, precio: string): number | null {
  const [c, p] = [aEscalado(cantidad), aEscalado(precio)];
  return c === null || p === null ? null : Number(dividirRedondeando(c * p, 1_000_000n));
}

/** La unidad como se dice de esa cantidad: `23 cajas`, `1 día`, `3 horas extra`, `2 quintales`. */
export function conSuUnidad(cantidad: string, unidad: string): string {
  const texto = /^[A-ZÁÉÍÓÚ][a-záéíóú ]+$/.test(unidad) ? unidad.toLowerCase() : unidad;
  return `${cantidadEscrita(cantidad)} ${Number(cantidad) === 1 ? texto : enPlural(texto)}`;
}

/** Las abreviaturas (`lb`, `qq`, `m²`) y los nombres de varias palabras se quedan como están, salvo su recargo. */
function enPlural(unidad: string): string {
  const conRecargo = /^(.+?)( con recargo| extra)$/.exec(unidad);
  if (conRecargo) return `${enPlural(conRecargo[1]!)}${conRecargo[2]}`;
  if (unidad.length <= 2 || !/^[a-záéíóúñü]+$/i.test(unidad) || unidad.endsWith('s')) return unidad;
  if (unidad.endsWith('z')) return `${unidad.slice(0, -1)}ces`;
  if (unidad.endsWith('ón')) return `${unidad.slice(0, -2)}ones`;
  return /[aeiouáéó]$/i.test(unidad) ? `${unidad}s` : `${unidad}es`;
}

export const quetzales = (centavos: number): string => `Q ${montoParaElPdf(centavos)}`;

export const porPrecio = (cantidad: string, unidad: string, precio: string): string =>
  `${conSuUnidad(cantidad, unidad)} × ${sinCerosDeSobra(precio)}`;

export const montoDe = (linea: LineaImprimible): number => aCentavos(linea.monto ?? '0');

export const daElImporte = (linea: LineaConCantidad): boolean =>
  linea.valor !== null && centavosDeLaCuenta(linea.cantidad, linea.valor) === montoDe(linea);

/** La cuenta tal cual, para la línea cuyo producto sí da el importe (o no hay otra cosa que decir). */
export const tal = (linea: LineaConCantidad): Explicacion => ({
  detalle:
    linea.valor === null
      ? sinCerosDeSobra(linea.cantidad)
      : `${sinCerosDeSobra(linea.cantidad)} × ${sinCerosDeSobra(linea.valor)}`,
});
