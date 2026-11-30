import { etiquetaDeClave, mesesAtrasados } from '../cierre/calendario-de-cierre.js';
import { primerMesSinImprimir, type MesesImpresos } from './continuidad-de-impresion.js';

/**
 * El aviso de libros atrasados (C. Trib. art. 94 num. 4: Q5,000 si las operaciones no se asientan en libros
 * habilitados dentro de los dos meses calendario siguientes). Si el primer mes que falta imprimir en definitivo en el
 * Libro Diario (el primero sin cubrir desde el inicio, no el siguiente al último impreso) terminó hace más de dos meses, dice cuál es. Solo aviso (P-5 = sí, solo aviso).
 */
export function avisoDeLibrosAtrasados(datos: {
  impresos: readonly MesesImpresos[];
  fechaDeInicio: string;
  hoy: string;
}): string | null {
  const pendiente = primerMesSinImprimir(datos);
  if (mesesAtrasados([pendiente], datos.hoy).length === 0) return null;
  return (
    `El Libro Diario no está impreso en definitivo desde ${etiquetaDeClave(pendiente)}, que terminó hace más de dos ` +
    'meses: las operaciones deben asentarse en libros habilitados dentro de los dos meses calendario siguientes ' +
    '(C. Trib. art. 94 num. 4). Es responsabilidad de la empresa.'
  );
}
