import type { ResultadoDeRegistro } from '../../servicios/dte-emitidos.api';
import { enGrupos, FILAS_POR_REGISTRO } from './datos-de-la-bandeja';

/** Dónde va el envío: la tanda que se está enviando y cuántos documentos ya respondió el servidor. */
export interface AvanceDeTandas {
  tanda: number;
  tandas: number;
  respondidos: number;
  total: number;
}

/** Por qué se detuvo el envío: la tanda que falló y lo que no se llegó a registrar. */
export interface CorteDeTandas {
  tanda: number;
  tandas: number;
  mensaje: string;
  /** Los de la tanda que falló y los de las siguientes. */
  sinConfirmar: string[];
  /** Los de la tanda que falló: el servidor pudo registrar algunos antes de fallar. */
  deLaTandaQueFallo: string[];
}

export interface ResultadoPorTandas {
  resultados: ResultadoDeRegistro[];
  corte: CorteDeTandas | null;
}

function corteDe(error: unknown, tandas: string[][], indice: number): CorteDeTandas {
  return {
    tanda: indice + 1,
    tandas: tandas.length,
    mensaje: error instanceof Error ? error.message : 'Ocurrió un error inesperado.',
    sinConfirmar: tandas.slice(indice).flat(),
    deLaTandaQueFallo: tandas[indice] ?? [],
  };
}

/**
 * Envía los ids en tandas de 100, una tras otra. Una respuesta con error en alguna fila no detiene el envío (esa fila
 * queda pendiente); si la solicitud de una tanda falla, se detiene y dice qué quedó sin confirmar.
 */
export async function registrarPorTandas(
  ids: readonly string[],
  enviarTanda: (ids: string[]) => Promise<ResultadoDeRegistro[]>,
  alAvanzar: (avance: AvanceDeTandas) => void,
): Promise<ResultadoPorTandas> {
  const tandas = enGrupos(ids, FILAS_POR_REGISTRO);
  const resultados: ResultadoDeRegistro[] = [];
  for (const [indice, tanda] of tandas.entries()) {
    alAvanzar({ tanda: indice + 1, tandas: tandas.length, respondidos: resultados.length, total: ids.length });
    try {
      resultados.push(...(await enviarTanda(tanda)));
    } catch (error) {
      return { resultados, corte: corteDe(error, tandas, indice) };
    }
  }
  return { resultados, corte: null };
}

const plural = (cantidad: number, singular: string, pluralDe: string): string =>
  `${cantidad} ${cantidad === 1 ? singular : pluralDe}`;

/** «Registrando la tanda 2 de 5: 100 de 480 documentos». */
export const textoDelAvance = ({ tanda, tandas, respondidos, total }: AvanceDeTandas): string =>
  `Registrando la tanda ${tanda} de ${tandas}: ${respondidos} de ${total} documentos.`;

/** Cuántas tandas se enviarán, para avisarlo en la ventana; `null` si cabe en una. */
export function textoDeLasTandas(documentos: number): string | null {
  const tandas = Math.ceil(documentos / FILAS_POR_REGISTRO);
  return tandas > 1 ? `Se envían en ${tandas} tandas de hasta ${FILAS_POR_REGISTRO}.` : null;
}

/** Lo que el usuario debe saber cuando el envío se detuvo. */
export function textoDelCorte(corte: CorteDeTandas, registrados: number): string[] {
  const { tanda, tandas, mensaje, sinConfirmar, deLaTandaQueFallo } = corte;
  return [
    `El envío se detuvo en la tanda ${tanda} de ${tandas}: ${mensaje}`,
    `Quedaron registrados ${plural(registrados, 'documento', 'documentos')} antes del corte. La tanda ${tanda} pudo registrarse en parte: la lista ya se actualizó, revise «Pendientes».`,
    `No se confirmaron ${plural(sinConfirmar.length, 'documento', 'documentos')}: ${deLaTandaQueFallo.length} de la tanda ${tanda} y los de las tandas siguientes. Márquelos de nuevo y vuelva a registrar.`,
  ];
}
