import type { UsoDeParcela } from './uso.js';

const CON_BOSQUE: readonly UsoDeParcela[] = ['bosque', 'plantacion_forestal', 'conservacion'];

/** Lo que hace falta de un uso para avisar del INAB. */
export interface UsoParaAvisar {
  uso: UsoDeParcela;
  licenciaInab: string | null;
}

export const AVISO_DE_LICENCIA_DEL_INAB =
  'Cambiar el uso de una tierra con bosque requiere licencia del INAB (Ley Forestal, Decreto 101-96).';

export const AVISO_DE_INCENTIVOS_FORESTALES =
  'Si la plantación está registrada o recibió incentivos (PROBOSQUE, PINPEP), revise sus compromisos con el INAB: puede tener que devolver el incentivo.';

/**
 * Los avisos al pasar de un uso a otro (`docs/modulos/diseno-parcelas.md` §3.6, V-5); nunca bloquean. De bosque,
 * plantación forestal o conservación a un uso que no es de bosque: la licencia del INAB (no se repite si ya se anotó
 * su número). Saliendo de una plantación forestal, además, sus incentivos. El texto no cita el artículo de la ley.
 */
export function avisosDeCambioDeUso(anterior: UsoDeParcela | null, nuevo: UsoParaAvisar): string[] {
  if (anterior === null || !CON_BOSQUE.includes(anterior)) return [];
  const avisos: string[] = [];
  if (!CON_BOSQUE.includes(nuevo.uso) && nuevo.licenciaInab === null) avisos.push(AVISO_DE_LICENCIA_DEL_INAB);
  if (anterior === 'plantacion_forestal' && nuevo.uso !== anterior) avisos.push(AVISO_DE_INCENTIVOS_FORESTALES);
  return avisos;
}

/** Un uso de la línea de tiempo de una parcela. */
export interface UsoDeLaLinea extends UsoParaAvisar {
  id: string;
  desde: string;
}

/** Los avisos de cada uso de la parcela, según el uso que lo precedió (por id); la lista puede venir en cualquier orden. */
export function avisosDeLaLinea(usos: readonly UsoDeLaLinea[]): Map<string, string[]> {
  const ordenados = [...usos].sort((a, b) => a.desde.localeCompare(b.desde));
  return new Map(ordenados.map((uso, i) => [uso.id, avisosDeCambioDeUso(ordenados[i - 1]?.uso ?? null, uso)]));
}
