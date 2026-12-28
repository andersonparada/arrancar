import { describe, expect, it } from 'vitest';
import { excelDelHato } from './reportes-del-hato.columnas.js';

describe('Excel del movimiento del hato', () => {
  it('escribe la especie como se lee en pantalla, no con su clave', () => {
    const fila = { especie: 'porcino', categoria: 'cerda' };
    const datos = { grupos: [{ propiedad: 'propio', filas: [fila], total: {} }], soloFincasAsignadas: false };

    const filas = excelDelHato.movimiento.filas(datos as never) as { especie?: string }[];

    expect(filas[0]?.especie).toBe('Cerdos');
  });
});
