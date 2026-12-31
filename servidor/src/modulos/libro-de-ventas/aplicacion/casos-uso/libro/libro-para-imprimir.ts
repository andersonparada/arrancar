import { createHash } from 'node:crypto';
import { COLUMNAS_DE_DINERO, type FilaDelLibro } from '../../../dominio/libro/fila-del-libro.js';
import { paginarLibro } from '../../../dominio/libro/paginacion-del-libro.js';
import { esLibroAuxiliar, notaDelAuxiliar } from '../../../dominio/libro/tipo-de-libro.js';
import { LibroConDemasiadasFilas } from '../../errores-de-emision.js';
import type { DatosDelPdfDelLibro, LibroArmado } from '../../puertos/puertos-del-libro.js';

/** Igual que la importación: más filas que esto no se imprime con folios. */
export const MAXIMO_DE_FILAS_DEL_PDF = 5000;
/** Sube cuando cambia el dibujo: una copia hecha con otra versión podría paginar distinto. */
export const VERSION_DE_PLANTILLA = 1;

/** Lo que el PDF necesita. @throws LibroConDemasiadasFilas si el libro pasa del tope. */
export function libroParaImprimir(armado: LibroArmado, primerFolio: number | null): DatosDelPdfDelLibro {
  const { libro } = armado;
  if (libro.filas.length > MAXIMO_DE_FILAS_DEL_PDF) {
    throw new LibroConDemasiadasFilas(libro.filas.length, MAXIMO_DE_FILAS_DEL_PDF);
  }
  return {
    empresa: armado.empresa,
    periodo: armado.periodo,
    titulo: armado.titulo,
    tipoDeLibro: libro.tipoDeLibro,
    libro: paginarLibro(libro.filas),
    resumen: libro.resumen,
    primerFolio: esLibroAuxiliar(armado.regimenIva) ? null : primerFolio,
    auxiliar: esLibroAuxiliar(armado.regimenIva),
    nota: notaDelAuxiliar(armado.regimenIva),
    deOtroMes: armado.deOtroMes,
  };
}

/**
 * sha256 del régimen y de las filas (documento, anulación y montos, en orden): dice si los datos cambiaron desde una
 * emisión. Un documento que pasa a anulado cambia la huella aunque sus montos queden en cero.
 */
export function huellaDelLibro(armado: LibroArmado): string {
  const huella = createHash('sha256');
  huella.update(`${armado.regimenIva}\n`);
  for (const fila of armado.libro.filas as FilaDelLibro[]) {
    const montos = COLUMNAS_DE_DINERO.map((columna) => fila[columna]).join(',');
    huella.update(`${fila.documentoId}|${fila.anulado ? 'A' : 'V'}|${montos}\n`);
  }
  return huella.digest('hex');
}
