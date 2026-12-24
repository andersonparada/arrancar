import { describe, expect, it } from 'vitest';
import type { FilaDeReporte } from '../../servicios/reportes.api';
import {
  bloquesDeReporte,
  celdaVacia,
  encabezadoLegible,
  esColumnaNumerica,
  lineasDeEncabezado,
} from './bloques-de-reporte';

const fila = (grupo: string | null, esTotal = false): FilaDeReporte => ({ grupo, esTotal, celdas: {} });

describe('bloquesDeReporte', () => {
  it('parte las filas cuando cambia el grupo y deja los totales con su grupo', () => {
    const bloques = bloquesDeReporte([fila('A'), fila('A'), fila('A', true), fila('B'), fila(null, true)]);
    expect(bloques.map((b) => [b.grupo, b.filas.length])).toEqual([
      ['A', 3],
      ['B', 1],
      [null, 1],
    ]);
  });

  it('sin grupos todo es un bloque y sin filas no hay bloques', () => {
    expect(bloquesDeReporte([fila(null), fila(null)])).toHaveLength(1);
    expect(bloquesDeReporte([])).toEqual([]);
  });
});

describe('ayudas de la tabla', () => {
  it('alinea a la derecha solo las cifras', () => {
    expect(esColumnaNumerica({ clave: 'a', titulo: 'A', tipo: 'costo' })).toBe(true);
    expect(esColumnaNumerica({ clave: 'a', titulo: 'A', tipo: 'fecha' })).toBe(false);
  });

  it('el cero no es una celda vacía', () => {
    expect(celdaVacia(0)).toBe(false);
    expect(celdaVacia('')).toBe(true);
    expect(celdaVacia(null)).toBe(true);
    expect(celdaVacia(undefined)).toBe(true);
  });

  it('arma las líneas del encabezado de impresión', () => {
    expect(lineasDeEncabezado([{ etiqueta: 'Corte', valor: '30/06/2026' }])).toEqual(['Corte: 30/06/2026']);
  });

  it('pone las fechas del encabezado con el formato de la empresa y deja lo demás', () => {
    const formatear = (fecha: string) => fecha.split('-').reverse().join('/');
    const encabezado = [
      { etiqueta: 'Período', valor: '2026-12-01 al hoy' },
      { etiqueta: 'Calculado', valor: 'Del cierre de 2026-11' },
    ];

    expect(encabezadoLegible(encabezado, formatear).map((l) => l.valor)).toEqual([
      '01/12/2026 al hoy',
      'Del cierre de 2026-11',
    ]);
  });
});
