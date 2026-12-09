import { PDF_O_FOTO, problemaDelDocumento } from '@/modulos/core/utilidades/documentos';
import type { Boleta } from '../../servicios/traslados.api';

/** Cómo corregir el archivo elegido para la boleta firmada, o `null` si sirve. */
export const problemaDeLaFirmada = (archivo: Pick<File, 'type' | 'size' | 'name'>): string | null =>
  problemaDelDocumento(archivo, PDF_O_FOTO);

/** Solo una boleta vigente admite el escaneo: la anulada conserva el que ya tenía. */
export const admiteFirmada = (boleta: Pick<Boleta, 'estado'>): boolean => boleta.estado === 'vigente';

/** El aviso al subir: dice si se adjuntó o reemplazó el escaneo. */
export const avisoDeFirmada = (reemplaza: boolean): string =>
  `La boleta firmada ${reemplaza ? 'se reemplazó' : 'se adjuntó'}.`;

/** Lo que se le dice a quien sube cuando el servidor rechaza el archivo o falla la conexión. */
export const mensajeDeErrorDeFirmada = (causa: unknown): string =>
  causa instanceof Error && causa.message ? causa.message : 'No se pudo subir el archivo. Intente de nuevo.';
