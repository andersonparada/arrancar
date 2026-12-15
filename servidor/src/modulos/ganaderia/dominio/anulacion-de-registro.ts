import { CambioSinEfecto } from './errores-de-animales.js';
import { MotivoMuyCorto } from './errores-de-traslados.js';
import type { EstadoDeRegistro } from './tipos-de-salida.js';

/** Quién anuló, cuándo y por qué. */
export interface AnulacionDeRegistro {
  por: string;
  en: Date;
  motivo: string;
}

/** Las columnas de la anulación que comparten compras, ventas y bajas. */
export interface MarcasDeAnulacion {
  estado: EstadoDeRegistro;
  anuladoEn: Date | null;
  anuladoPor: string | null;
  motivoDeAnulacion: string | null;
}

const MOTIVO_MINIMO = 5;
const MOTIVO_MAXIMO = 300;

/**
 * Devuelve el registro anulado, con su anulación completa.
 * @throws CambioSinEfecto si ya estaba anulado.
 * @throws MotivoMuyCorto si el motivo lleva menos de 5 caracteres o más de 300.
 */
export function anulado<T extends MarcasDeAnulacion>(propiedades: T, anulacion: AnulacionDeRegistro, cosa: string): T {
  if (propiedades.estado === 'anulado') throw new CambioSinEfecto(`${cosa} ya está anulada.`);
  const motivo = anulacion.motivo.trim();
  if (motivo.length < MOTIVO_MINIMO || motivo.length > MOTIVO_MAXIMO)
    throw new MotivoMuyCorto('El motivo lleva de 5 a 300 caracteres.');
  return {
    ...propiedades,
    estado: 'anulado',
    anuladoEn: anulacion.en,
    anuladoPor: anulacion.por,
    motivoDeAnulacion: motivo,
  };
}
