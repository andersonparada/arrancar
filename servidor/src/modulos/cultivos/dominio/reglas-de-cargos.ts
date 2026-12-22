import { CargoDeDepreciacionRepetido, CargoInvalido, CargoMayorQueLaDepreciacion } from './errores-de-cargos.js';

/** Las clases de ciclo que pueden recibir directo la depreciación de un activo dedicado (galera, horno, silo). */
export const CLASES_CON_ACTIVO_DEDICADO: readonly string[] = ['anual', 'productivo'];

/** Los rubros que reciben la depreciación cuando el usuario no elige otro (§5.11 b). */
export const RUBRO_DE_PLANTACION = 'Otros';
export const RUBRO_DE_MAQUINARIA = 'Preparación de tierra';

/** @throws CargoInvalido si el mes no es el primer día de un mes. */
export function exigirMesDeCargo(mes: string): void {
  if (!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(mes))
    throw new CargoInvalido('El mes se escribe como el primer día: aaaa-mm-01.');
}

/**
 * Cuánto se carga: lo pedido o, sin pedir nada, lo que falta de la depreciación del mes. Nunca más de lo que falta.
 * @throws CargoDeDepreciacionRepetido si ya no queda nada por cargar.
 * @throws CargoMayorQueLaDepreciacion si lo pedido pasa de lo que falta.
 * @throws CargoInvalido si lo pedido no es positivo.
 */
export function montoACargar(entrada: {
  depreciacionCentavos: number;
  cargadoCentavos: number;
  pedidoCentavos: number | null;
}): number {
  const { depreciacionCentavos, cargadoCentavos, pedidoCentavos } = entrada;
  const falta = depreciacionCentavos - cargadoCentavos;
  if (falta <= 0) throw new CargoDeDepreciacionRepetido('Ya se cargó toda la depreciación de ese activo en ese mes.');
  if (pedidoCentavos === null) return falta;
  if (pedidoCentavos <= 0) throw new CargoInvalido('El monto del cargo debe ser mayor que cero.');
  if (pedidoCentavos > falta) throw new CargoMayorQueLaDepreciacion();
  return pedidoCentavos;
}

/** El aviso de cargar una depreciación de antes del inicio de la contabilidad: ese costo pudo cargarse en la apertura. */
export const AVISO_DEPRECIACION_ANTERIOR_AL_INICIO =
  'Esta depreciación es de antes de que empezara la contabilidad. Si el costo de este ciclo ya se cargó en la apertura, no la cargue de nuevo';
