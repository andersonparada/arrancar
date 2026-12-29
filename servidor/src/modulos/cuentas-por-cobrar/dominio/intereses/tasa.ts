/** Los límites de la tasa de mora (dictámenes del contador y del abogado, 28-12-2026) y el IVA incluido en el interés. */
import { FaltaElMotivoDeLaTasa, TasaBloqueada } from './errores-de-intereses.js';

/** El promedio ponderado de la tasa activa de los bancos, con su fuente y su fecha, y el factor del tope. */
export interface TasaDeReferencia {
  promedio: number;
  fuente: string;
  fecha: string;
  factor: number;
}

/** El interés legal es el promedio menos estos puntos (Código Civil, art. 1947): es la tasa que se propone. */
const PUNTOS_DEL_INTERES_LEGAL = 2;

const dosDecimales = (valor: number): number => Math.round(valor * 100) / 100;

export const tasaMaxima = ({ promedio, factor }: TasaDeReferencia): number => dosDecimales(promedio * factor);

export const tasaPropuesta = ({ promedio }: TasaDeReferencia): number =>
  dosDecimales(Math.max(0, promedio - PUNTOS_DEL_INTERES_LEGAL));

export type NivelDeTasa = 'permitida' | 'con_motivo' | 'bloqueada';

export function nivelDeTasa(tasaAnual: number, referencia: TasaDeReferencia): NivelDeTasa {
  if (tasaAnual > tasaMaxima(referencia)) return 'bloqueada';
  return tasaAnual > referencia.promedio ? 'con_motivo' : 'permitida';
}

/**
 * @throws TasaBloqueada si pasa del tope; la empresa no puede saltárselo.
 * @throws FaltaElMotivoDeLaTasa si pasa del promedio bancario y no se explica.
 */
export function exigirTasaPermitida(tasaAnual: number, referencia: TasaDeReferencia, motivo: string | null): void {
  const nivel = nivelDeTasa(tasaAnual, referencia);
  if (nivel === 'bloqueada') {
    throw new TasaBloqueada(
      `Esta tasa pasa de ${tasaMaxima(referencia)} % anual. Arrancar no permite cobrarla por el riesgo de usura. ` +
        'Es un límite del sistema, no una tasa máxima fijada por la ley.',
    );
  }
  if (nivel === 'con_motivo' && !motivo) {
    throw new FaltaElMotivoDeLaTasa(
      `La tasa pasa del promedio de los bancos (${referencia.promedio} % anual). Un juez podría reducirla: escriba el motivo.`,
    );
  }
}

/** El IVA que ya va dentro de un interés (Ley del IVA, art. 10); cero si el régimen no genera débito fiscal. */
export const ivaIncluido = (centavos: number, conIva: boolean): number =>
  conIva ? centavos - Math.round((centavos * 100) / 112) : 0;
