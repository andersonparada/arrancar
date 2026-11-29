import type { DocumentoDelLibro } from './documento-del-libro.js';
import { filaDelLibro, type FilaDelLibro } from './fila-del-libro.js';
import { resumenDelLibro, type ResumenDelLibro } from './resumen-del-libro.js';
import type { TipoDeLibro } from './tipo-de-libro.js';

export interface LibroDelPeriodo {
  tipoDeLibro: TipoDeLibro;
  /** Las filas del libro y, al final, las del anexo de notas de abono. */
  filas: FilaDelLibro[];
  resumen: ResumenDelLibro;
}

/**
 * Arma el libro con los documentos ya ordenados (emisión, tipo, serie y número): las notas de abono van al anexo, al
 * final y fuera de los totales (V-5); reparte, numera y resume.
 */
export function libroDelPeriodo(documentos: DocumentoDelLibro[], tipoDeLibro: TipoDeLibro): LibroDelPeriodo {
  const delLibro = documentos.filter((d) => d.tipo !== 'nota_de_abono');
  const anexo = documentos.filter((d) => d.tipo === 'nota_de_abono');
  const filas = [...delLibro, ...anexo].map((documento, indice) => filaDelLibro(documento, indice + 1));
  return { tipoDeLibro, filas, resumen: resumenDelLibro(filas) };
}
