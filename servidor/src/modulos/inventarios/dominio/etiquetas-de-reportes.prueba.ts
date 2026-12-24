import { describe, expect, it } from 'vitest';
import { CLASES_DE_DOCUMENTO } from './documento.js';
import { ETIQUETA_DE_CLASE_DE_DOCUMENTO, etiquetaDe } from './etiquetas-de-reportes.js';

describe('nombre de las clases de documento en los reportes', () => {
  it('ninguna sale con su código interno, tampoco las que nacen de otro módulo', () => {
    const sinNombre = CLASES_DE_DOCUMENTO.filter(
      (clase) => etiquetaDe(ETIQUETA_DE_CLASE_DE_DOCUMENTO, clase) === clase,
    );

    expect(sinNombre).toEqual([]);
    expect(ETIQUETA_DE_CLASE_DE_DOCUMENTO.salida_por_venta).toBe('Salida por venta');
  });
});
