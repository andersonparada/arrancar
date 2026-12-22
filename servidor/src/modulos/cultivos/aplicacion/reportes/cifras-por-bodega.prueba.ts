import { describe, expect, it } from 'vitest';
import type { VistaDeReporte } from '../dto/reporte.dto.js';
import { LEYENDA_DE_AJUSTES_SIN_CALCULAR, sinAjustesParciales } from './cifras-por-bodega.js';

const vista = (veTodasLasBodegas: boolean) => ({ veTodasLasBodegas }) as VistaDeReporte;
const filas = [
  { ciclo: 'A', margen: '10.00', conAjuste: 'si' },
  { ciclo: 'B', margen: '20.00', conAjuste: null },
];

describe('los ajustes del cierre sin todas las bodegas', () => {
  it('salen vacíos solo en los ciclos con ajuste, con su leyenda y sin total', () => {
    const resultado = sinAjustesParciales(filas, ['margen'], vista(false));

    expect(resultado.filas.map((f) => f.margen)).toEqual([null, '20.00']);
    expect(resultado.vaciadas).toEqual(['margen']);
    expect(resultado.leyenda).toEqual([LEYENDA_DE_AJUSTES_SIN_CALCULAR]);
  });

  it('con todas las bodegas, o sin ciclos con ajuste, no se toca nada', () => {
    for (const resultado of [
      sinAjustesParciales(filas, ['margen'], vista(true)),
      sinAjustesParciales([filas[1]!], ['margen'], vista(false)),
    ]) {
      expect(resultado.vaciadas).toEqual([]);
      expect(resultado.leyenda).toEqual([]);
      expect(resultado.filas.at(-1)).toMatchObject({ margen: '20.00' });
    }
  });
});
