import { marcasDe, type MarcasDeLaBase } from './base-de-embargo.js';
import type { DescuentoDeCalculo } from './entrada.js';
import { esAlimentosVigentes, tomaIndemnizacion } from './orden-de-embargos.js';
import type { RepartoPorFuente } from './salida.js';

/** Lo que una orden anterior ya retuvo y, en el finiquito, de qué fuentes lo tomó (sin reparto en el recibo ordinario). */
export interface RetencionPrevia {
  descuento: DescuentoDeCalculo;
  monto: number;
  reparto: RepartoPorFuente | null;
}

/** Lo retenido por un grupo de órdenes, ya sumado, y la unión de lo que alcanzan las que retuvieron algo. */
export interface Suma extends MarcasDeLaBase {
  total: number;
  /** Lo que toda orden alcanza: lo salarial o, sin reparto por fuente, el monto entero. */
  salarial: number;
  anual: number;
  indemnizacion: number;
}

/**
 * Lo retenido hasta ahora, por clase. Se suma al vuelo para medir el tope de la siguiente orden sin volver a recorrer las
 * anteriores, que haría crecer el cálculo con el cuadrado de las órdenes.
 */
export interface Acumulado {
  alimentos: Suma;
  comunes: Suma;
}

const SIN_SUMA: Suma = {
  total: 0,
  salarial: 0,
  anual: 0,
  indemnizacion: 0,
  incluyeBonificacion: false,
  alcanzaAguinaldoYBono14: false,
  tomaIndemnizacion: false,
};

export const SIN_RETENCIONES: Acumulado = { alimentos: SIN_SUMA, comunes: SIN_SUMA };

export const unir = (a: Suma, b: Suma): Suma => ({
  total: a.total + b.total,
  salarial: a.salarial + b.salarial,
  anual: a.anual + b.anual,
  indemnizacion: a.indemnizacion + b.indemnizacion,
  incluyeBonificacion: a.incluyeBonificacion || b.incluyeBonificacion,
  alcanzaAguinaldoYBono14: a.alcanzaAguinaldoYBono14 || b.alcanzaAguinaldoYBono14,
  tomaIndemnizacion: a.tomaIndemnizacion || b.tomaIndemnizacion,
});

function sumaDe({ descuento, monto, reparto }: RetencionPrevia): Suma {
  return {
    ...marcasDe(descuento),
    total: monto,
    salarial: reparto?.salarial ?? monto,
    anual: reparto === null ? 0 : reparto.aguinaldo + reparto.bono14,
    indemnizacion: reparto?.indemnizacion ?? 0,
  };
}

/** Lo acumulado con una retención más; la que no retuvo nada no cuenta. */
export function conRetencion(acumulado: Acumulado, previa: RetencionPrevia): Acumulado {
  if (previa.monto <= 0) return acumulado;
  const clase = esAlimentosVigentes(previa.descuento) ? 'alimentos' : 'comunes';
  return { ...acumulado, [clase]: unir(acumulado[clase], sumaDe(previa)) };
}

export const acumular = (previas: readonly RetencionPrevia[]): Acumulado =>
  previas.reduce(conRetencion, SIN_RETENCIONES);

/** Lo que las anteriores tomaron de las fuentes que la orden también alcanza. */
export const tomadoDeLoQueAlcanza = (suma: Suma, orden: DescuentoDeCalculo): number =>
  suma.salarial +
  (orden.alcanzaAguinaldoYBono14 ? suma.anual : 0) +
  (tomaIndemnizacion(orden) ? suma.indemnizacion : 0);
