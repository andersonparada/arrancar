import type { FilaDeReporte } from '../dto/reporte.dto.js';

export const NOTA_DE_NO_PEDIR = 'La empresa no pide la parcela al cosechar.';

/** Si algún ciclo del reporte quedó con la cifra vacía porque parte de su cosecha no dice de qué parcela salió. */
export const hayPendiente = (filas: readonly FilaDeReporte[]): boolean =>
  filas.some((fila) => fila.conPendiente === 'si');

/** Solo cuando hay cifras vacías por eso y la empresa no pide la parcela. */
export const notaDeNoPedir = (filas: readonly FilaDeReporte[], pideLaParcela: boolean): string[] =>
  hayPendiente(filas) && !pideLaParcela ? [NOTA_DE_NO_PEDIR] : [];
