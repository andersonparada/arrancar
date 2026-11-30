import { etiquetaDeClave, mesesAtrasados } from '../cierre/calendario-de-cierre.js';
import type { ClaveDePeriodo } from '../periodo.js';
import { mesDeInicioDe } from './solicitud-de-libro.js';

/** El mes que sigue al último impreso (después de diciembre, enero); sin impresiones, el mes del inicio. */
function primerMesSinImprimir(datos: { ultimoImpreso: ClaveDePeriodo | null; fechaDeInicio: string }): ClaveDePeriodo {
  const { ultimoImpreso, fechaDeInicio } = datos;
  if (!ultimoImpreso) return mesDeInicioDe(fechaDeInicio);
  if (ultimoImpreso.mes >= 12) return { ejercicio: ultimoImpreso.ejercicio + 1, mes: 1 };
  return { ejercicio: ultimoImpreso.ejercicio, mes: ultimoImpreso.mes + 1 };
}

/**
 * El aviso de libros atrasados (C. Trib. art. 94 num. 4: Q5,000 si las operaciones no se asientan en libros
 * habilitados dentro de los dos meses calendario siguientes). Si el primer mes que falta imprimir en definitivo en el
 * Libro Diario terminó hace más de dos meses, dice cuál es. Solo aviso (P-5 = sí, solo aviso).
 */
export function avisoDeLibrosAtrasados(datos: {
  ultimoImpreso: ClaveDePeriodo | null;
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
