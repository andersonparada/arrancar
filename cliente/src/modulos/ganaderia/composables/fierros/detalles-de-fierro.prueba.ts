import { describe, expect, it } from 'vitest';
import type { Fierro } from '../../servicios/fierros.api';
import { archivosDeFierro } from './detalles-de-fierro';

const fierro = (imagenArchivoId: string | null, documentoArchivoId: string | null) =>
  ({ imagenArchivoId, documentoArchivoId }) as Fierro;

describe('archivos del fierro en la tarjeta', () => {
  it('dice cuáles están guardados', () => {
    expect(archivosDeFierro(fierro(null, null))).toBe('Sin archivos');
    expect(archivosDeFierro(fierro('a', null))).toBe('Solo la imagen');
    expect(archivosDeFierro(fierro(null, 'b'))).toBe('Solo el documento');
    expect(archivosDeFierro(fierro('a', 'b'))).toBe('Imagen y documento');
  });
});
