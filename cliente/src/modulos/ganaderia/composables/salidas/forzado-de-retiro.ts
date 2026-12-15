import type { ForzadoDeRetiro } from '../../servicios/ventas.api';

/** Lo que se escribe cuando el servidor dijo que hay animales en retiro de carne y quien puede forzar decide seguir. */
export interface ForzadoEscrito {
  /** Por qué se sigue pese al retiro; vacío si no se va a forzar. */
  motivoDeForzado: string;
  /** El servidor dijo que hay animales en retiro de carne y la persona tiene el permiso de forzar. */
  pideForzar: boolean;
}

/** El código con que el servidor rechaza una venta, un consumo o una donación de animales en retiro de carne. */
export const CODIGO_DE_ANIMAL_EN_RETIRO = 'animal_en_retiro';

/** El forzado que viaja al servidor: solo si se pidió y se explicó; si no, `null`. */
export function forzadoDe(edicion: ForzadoEscrito): ForzadoDeRetiro | null {
  const motivo = edicion.motivoDeForzado.trim();
  return edicion.pideForzar && motivo ? { motivo } : null;
}

/** Con el forzado pedido hace falta el motivo, de 10 a 300 letras. */
export function erroresDeForzado(edicion: ForzadoEscrito): Record<string, string> {
  if (!edicion.pideForzar) return {};
  const motivo = edicion.motivoDeForzado.trim();
  if (motivo.length >= 10 && motivo.length <= 300) return {};
  return { motivo: 'Explique por qué sigue pese al retiro: de 10 a 300 letras.' };
}

/** Deja el forzado como al principio: sin motivo y sin pedirlo (lo que se eligió cambió y el retiro ya no vale). */
export function quitarForzado(edicion: ForzadoEscrito): void {
  edicion.pideForzar = false;
  edicion.motivoDeForzado = '';
}
