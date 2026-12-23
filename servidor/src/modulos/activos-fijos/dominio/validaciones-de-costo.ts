import type { DatosDeCostoManual } from './propiedades-de-costo.js';
import { CostoInvalido } from './errores-de-costo.js';
import { CONTRAPARTIDAS_DE_COSTO_MANUAL, type ContrapartidaDeCosto } from './tipos-de-costo.js';

export const MOTIVO_MAXIMO = 300;
export const SOPORTE_MAXIMO = 150;

export function textoLimitado(valor: string | null, etiqueta: string, maximo: number): string | null {
  const limpio = valor?.trim() ?? '';
  if (limpio.length > maximo) throw new CostoInvalido(`"${etiqueta}" no puede pasar de ${maximo} caracteres.`);
  return limpio || null;
}

/** La procedencia se pide siempre, también sin Contabilidad (P-1 de CT-ORI-g). */
export function contrapartidaValida(contrapartida: ContrapartidaDeCosto | null): ContrapartidaDeCosto {
  if (!contrapartida || !CONTRAPARTIDAS_DE_COSTO_MANUAL.includes(contrapartida))
    throw new CostoInvalido('Elija de dónde sale este costo.');
  return contrapartida;
}

/** El costo que sale fuera del libro fiscal lleva su motivo; el que va, no (V-8). */
export function datosFiscalesValidos({ aplicaAlLibroFiscal, motivoFueraDelLibroFiscal }: DatosDeCostoManual) {
  const motivo = textoLimitado(motivoFueraDelLibroFiscal, 'Motivo', MOTIVO_MAXIMO);
  if (!aplicaAlLibroFiscal && !motivo)
    throw new CostoInvalido('Escriba por qué el costo queda fuera del libro fiscal.');
  return { aplicaAlLibroFiscal, motivoFueraDelLibroFiscal: aplicaAlLibroFiscal ? null : motivo };
}
