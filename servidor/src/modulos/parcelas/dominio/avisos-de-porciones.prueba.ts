import { describe, expect, it } from 'vitest';
import {
  AVISO_DE_MADRE_CON_USO,
  avisosDeMadreConUso,
  avisosDePorcionesDeLaParcela,
  avisosDePorcionesDelInmueble,
  notasDeSuperficie,
} from './avisos-de-porciones.js';

const finca = { inmuebleNombre: 'Finca El Roble', superficieRegistralM2: '1000.00' };

describe('porciones de un inmueble', () => {
  it('avisa si la suma pasa la superficie registral', () => {
    const avisos = avisosDePorcionesDelInmueble([{ ...finca, sumaDePorcionesM2: '1000.01' }]);

    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toContain('Finca El Roble');
  });

  it('no avisa si la suma es igual o menor', () => {
    expect(avisosDePorcionesDelInmueble([{ ...finca, sumaDePorcionesM2: '1000.00' }])).toEqual([]);
  });

  it('no avisa si el inmueble no tiene superficie registral', () => {
    const sinSuperficie = { ...finca, superficieRegistralM2: null, sumaDePorcionesM2: '5.00' };

    expect(avisosDePorcionesDelInmueble([sinSuperficie])).toEqual([]);
  });
});

describe('porciones de una parcela', () => {
  it('avisa si la suma de las porciones no coincide con el total', () => {
    const avisos = avisosDePorcionesDeLaParcela({ superficieTotalM2: '10000.00', porciones: ['3000.00', '2000.50'] });

    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toContain('5000.50');
  });

  it('no avisa si coinciden', () => {
    const coinciden = { superficieTotalM2: '5000.00', porciones: ['3000.00', '2000.00'] };

    expect(avisosDePorcionesDeLaParcela(coinciden)).toEqual([]);
  });

  it('no avisa sin medición, sin porciones o con alguna porción sin escribir', () => {
    expect(avisosDePorcionesDeLaParcela({ superficieTotalM2: null, porciones: ['3000.00'] })).toEqual([]);
    expect(avisosDePorcionesDeLaParcela({ superficieTotalM2: '5000.00', porciones: [] })).toEqual([]);
    expect(avisosDePorcionesDeLaParcela({ superficieTotalM2: '5000.00', porciones: ['3000.00', null] })).toEqual([]);
  });
});

describe('madre con uso vigente', () => {
  it('avisa solo con hijas activas y uso vigente', () => {
    expect(avisosDeMadreConUso(2, true)).toEqual([AVISO_DE_MADRE_CON_USO]);
    expect(avisosDeMadreConUso(0, true)).toEqual([]);
    expect(avisosDeMadreConUso(2, false)).toEqual([]);
  });

  it('limita al reporte lo de las subparcelas y no sugiere quitar el uso, que sí cuenta en el reparto', () => {
    expect(AVISO_DE_MADRE_CON_USO).toContain('En el reporte de superficie por uso cuentan solo las subparcelas');
    expect(AVISO_DE_MADRE_CON_USO).toContain('para repartir los costos comunes de la finca, este uso vale');
    expect(AVISO_DE_MADRE_CON_USO).toContain('No lo cierre si esa tierra se sigue cultivando.');
    expect(AVISO_DE_MADRE_CON_USO).not.toMatch(/no suma|debe estar en las subparcelas/);
  });
});

describe('nota del reporte de superficie', () => {
  it('no dice nada sin madres con subparcelas sin medición', () => {
    expect(notasDeSuperficie([])).toEqual([]);
  });

  it('nombra la parcela, o cuenta las que son y recorta la lista a diez', () => {
    expect(notasDeSuperficie(['A-1'])[0]).toContain('una parcela medida no se cuenta porque tiene');
    const muchas = Array.from({ length: 12 }, (_, i) => `P-${i}`);

    expect(notasDeSuperficie(muchas)[0]).toContain('12 parcelas medidas');
    expect(notasDeSuperficie(muchas)[0]).toContain('P-9 y 2 más');
  });
});
