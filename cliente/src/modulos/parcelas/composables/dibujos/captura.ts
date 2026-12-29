/** De las lecturas del GPS a una esquina. Las lecturas no salen del teléfono: solo la mediana y su precisión. */
import type { Posicion } from '../../servicios/dibujos.api';

export interface Lectura {
  latitud: number;
  longitud: number;
  precisionM: number;
}

export const PRECISION_BUENA_M = 8;
export const PRECISION_MAXIMA_M = 30;

export type CalidadDeSenal = 'sin_senal' | 'buena' | 'regular' | 'mala' | 'inservible';

export function calidadDeSenal(precisionM: number | null, avisarDesde: number): CalidadDeSenal {
  if (precisionM === null) return 'sin_senal';
  if (precisionM <= PRECISION_BUENA_M) return 'buena';
  if (precisionM <= avisarDesde) return 'regular';
  return precisionM <= PRECISION_MAXIMA_M ? 'mala' : 'inservible';
}

export const TEXTO_DE_CALIDAD: Record<CalidadDeSenal, string> = {
  sin_senal: 'Buscando señal…',
  buena: 'Señal buena',
  regular: 'Señal regular',
  mala: 'Señal mala: salga a cielo abierto y espere un momento',
  inservible: 'Así no se puede marcar (suele ser ubicación por Wi-Fi): active el GPS y salga a cielo abierto',
};

export interface EsquinaLeida {
  posicion: Posicion;
  precisionM: number;
  lecturas: number;
}

function mediana(numeros: number[]): number {
  const orden = [...numeros].sort((a, b) => a - b);
  const medio = Math.floor(orden.length / 2);
  const alto = orden[medio] as number;
  return orden.length % 2 === 1 ? alto : ((orden[medio - 1] as number) + alto) / 2;
}

const a7 = (grados: number): number => Math.round(grados * 1e7) / 1e7;

/** La mediana de las lecturas utilizables; `null` si ninguna bajó de 30 m. */
export function esquinaDeLecturas(lecturas: Lectura[]): EsquinaLeida | null {
  const utiles = lecturas.filter(({ precisionM }) => precisionM <= PRECISION_MAXIMA_M);
  if (utiles.length === 0) return null;
  return {
    posicion: [a7(mediana(utiles.map((l) => l.longitud))), a7(mediana(utiles.map((l) => l.latitud)))],
    precisionM: Math.round(mediana(utiles.map((l) => l.precisionM)) * 10) / 10,
    lecturas: utiles.length,
  };
}
