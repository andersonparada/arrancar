import { aCentilitros } from './litros.js';

/** Lo que el ordeño le dice a los avisos: lo que se llevó la casa, lo descartado y cuántas hembras siguen en retiro. */
export interface DatosParaAvisarDelOrdeno {
  litrosConsumoInterno: string;
  litrosDescartados: string;
  hembrasEnRetiro: number;
  /** Si el Libro de compras dice que la empresa está en el régimen general de IVA ese día (sin libro, no). */
  regimenGeneral: boolean;
}

/**
 * Los avisos del ordeño; no bloquean nada (`diseno-ganaderia.md` §3.7 y §3.8):
 * - En régimen general, la leche de consumo interno es un retiro gravado con IVA (Ley del IVA art. 3 num. 6) y la que se
 *   regala puede estar gravada (num. 9). La de terneros no lo es y la descartada es perecedera.
 * - Si hay hembras en retiro de leche en la finca y no se descartó nada, su leche va a descarte.
 */
export function avisosDelOrdeno(datos: DatosParaAvisarDelOrdeno): string[] {
  const avisos: string[] = [];
  if (datos.regimenGeneral && aCentilitros(datos.litrosConsumoInterno) > 0)
    avisos.push(
      'La leche que se lleva el dueño, un socio o un empleado es un retiro gravado con IVA (Ley del IVA art. 3 num. 6); ' +
        'la que se regala puede estar gravada (art. 3 num. 9).',
    );
  if (datos.hembrasEnRetiro > 0 && aCentilitros(datos.litrosDescartados) === 0)
    avisos.push(
      `${datos.hembrasEnRetiro} hembra(s) de la finca están en retiro de leche: su leche va a descarte y no se vende.`,
    );
  return avisos;
}
