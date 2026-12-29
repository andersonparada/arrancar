import { describe, expect, it } from 'vitest';
import { columnasDeLaTarjeta, filasDeVista, sinDatos, textoDeCelda } from './celdas-de-reporte';

const columna = (clave: string, tipo: 'texto' | 'porcentaje' | 'dinero' = 'texto') => ({ clave, titulo: clave, tipo });

describe('las celdas de un reporte', () => {
  it('lo que no se calculó sale con raya y el margen con su signo', () => {
    expect(textoDeCelda(columna('venta', 'dinero'), null)).toBe('—');
    expect(textoDeCelda(columna('margen', 'porcentaje'), '30.1')).toBe('30.1 %');
  });

  it('los totales van al final y en la tarjeta solo lo que tiene cifra', () => {
    const tabla = { columnas: [], filas: [{ a: 'x', b: '1' }], totales: { b: '1' } };
    const filas = filasDeVista(tabla);

    expect(filas.map((f) => f.esTotal)).toEqual([false, true]);
    expect(columnasDeLaTarjeta([columna('a'), columna('b'), columna('c')], filas[0]!).map((c) => c.clave)).toEqual([
      'b',
    ]);
  });

  it('sin filas ni en sus secciones no hay datos', () => {
    expect(sinDatos({ filas: [], secciones: [{ filas: [] }] })).toBe(true);
    expect(sinDatos({ filas: [], secciones: [{ filas: [1] }] })).toBe(false);
  });
});
