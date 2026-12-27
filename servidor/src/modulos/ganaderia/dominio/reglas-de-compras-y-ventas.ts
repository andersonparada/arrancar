import type { DatoInvalido } from '../../core/compartido/dominio/errores.js';

/** Lo que comparten las compras y las ventas: guía de movilización, peso y precio. */
export interface DatosComunesDeSalida {
  cabezas: number;
  pesoTotalKg: string | null;
  precioTotal: string | null;
  /** Solo las ventas lo llevan. */
  precioPorKg?: string | null;
  moneda: string | null;
  guiaDeMovilizacion: string | null;
  fechaDeLaGuia: string | null;
  observaciones: string | null;
}

type ErrorDeDatos = new (mensaje: string) => DatoInvalido;

const NUMERO_POSITIVO = /^\d{1,12}(\.\d{1,4})?$/;

/** Un número en texto, mayor que cero (nulo pasa: son datos opcionales). */
export function exigirPositivo(valor: string | null, campo: string, Fallo: ErrorDeDatos): void {
  if (valor === null) return;
  if (!NUMERO_POSITIVO.test(valor) || Number(valor) <= 0)
    throw new Fallo(`"${campo}" debe ser un número mayor que cero.`);
}

/** Un texto opcional recortado de 1 a `maximo` caracteres. */
export function exigirTextoCorto(
  valor: string | null,
  { maximo, campo }: { maximo: number; campo: string },
  Fallo: ErrorDeDatos,
): void {
  if (valor === null) return;
  if (valor.length < 1 || valor.length > maximo || valor !== valor.trim())
    throw new Fallo(`"${campo}" lleva de 1 a ${maximo} caracteres, sin espacios a los lados.`);
}

/**
 * Las reglas que comparten compras y ventas.
 * @throws la clase de error que se pase (`CompraInvalida` o `VentaInvalida`).
 */
export function exigirDatosComunes(datos: DatosComunesDeSalida, Fallo: ErrorDeDatos): void {
  if (!Number.isInteger(datos.cabezas) || datos.cabezas <= 0)
    throw new Fallo('Las cabezas deben ser mayores que cero.');
  exigirPositivo(datos.pesoTotalKg, 'Peso total', Fallo);
  exigirPositivo(datos.precioTotal, 'Precio total', Fallo);
  const conPrecio = datos.precioTotal !== null || (datos.precioPorKg ?? null) !== null;
  if (conPrecio !== (datos.moneda !== null)) throw new Fallo('El precio y la moneda se dan juntos.');
  exigirTextoCorto(datos.guiaDeMovilizacion, { maximo: 40, campo: 'Guía de movilización' }, Fallo);
  exigirTextoCorto(datos.observaciones, { maximo: 300, campo: 'Observaciones' }, Fallo);
  if (datos.fechaDeLaGuia !== null && datos.guiaDeMovilizacion === null)
    throw new Fallo('La fecha de la guía necesita el número de la guía.');
}

/** Una compra o una venta es de animales con arete o de cabezas de lotes, nunca de los dos ni de ninguno. */
export function exigirUnaSolaForma(
  { animales, lineas }: { animales: number; lineas: number },
  Invalida: new (mensaje: string) => Error,
): void {
  if (animales > 0 === lineas > 0) throw new Invalida('Elija animales o cabezas de lotes, no los dos ni ninguno.');
}

/** Con cabezas de lote nada frena un reintento (no hay aretes): la captura lleva su clave. */
export function exigirClaveConCabezas(
  clave: string | null | undefined,
  Invalida: new (mensaje: string) => Error,
): string {
  if (!clave) throw new Invalida('Falta la clave de captura de la venta o compra de cabezas.');
  return clave;
}
