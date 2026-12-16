import { describe, expect, it } from 'vitest';
import type { ParcelaDeCiclo } from '../../servicios/ciclos.api';
import {
  datosDePerdida,
  faltaParaGuardar,
  parcelasParaElegir,
  perdidaNueva,
  type ContextoDePerdida,
  type EdicionDePerdida,
} from './edicion-de-perdida';

const contexto: ContextoDePerdida = {
  factores: { metrosPorVara: 0.835905, varasCuadradasPorManzana: 10000, varasCuadradasPorCaballeria: 645816 },
  varasPorLadoDeCuerda: 25,
};

const parcela = (id: string, codigo: string): ParcelaDeCiclo => ({
  parcelaId: id,
  parcelaCodigo: codigo,
  parcelaNombre: `Lote ${codigo}`,
  areaSembradaM2: '6988.00',
  cantidadOriginal: null,
  unidadOriginal: null,
  varasPorLadoDeCuerda: null,
  factorDeOcupacion: '1',
});

function completa(): EdicionDePerdida {
  const edicion = perdidaNueva('2026-12-15', { cicloId: 'c1' });
  edicion.causa = 'granizo';
  edicion.porcentaje = '30';
  edicion.parcelas = parcelasParaElegir([parcela('p1', 'B-2'), parcela('p2', 'A-1')]);
  edicion.parcelas[0]!.elegida = true;
  return edicion;
}

describe('parcelasParaElegir', () => {
  it('las ordena por código y marca la parcela cuando es la única', () => {
    expect(parcelasParaElegir([parcela('p1', 'B'), parcela('p2', 'A')]).map(({ parcelaId }) => parcelaId)).toEqual([
      'p2',
      'p1',
    ]);
    expect(parcelasParaElegir([parcela('p1', 'A')])[0]!.elegida).toBe(true);
    expect(parcelasParaElegir([parcela('p1', 'A'), parcela('p2', 'B')])[0]!.elegida).toBe(false);
  });
});

describe('parcelasParaElegir desde las listas para elegir', () => {
  it('arma cada parcela con su texto, su área sembrada y sin marcar cuando hay varias', () => {
    const delCatalogo = [
      { parcelaId: 'p1', parcelaCodigo: 'B-2', parcelaNombre: 'Loma', areaSembradaM2: '3490.00' },
      { parcelaId: 'p2', parcelaCodigo: 'A-1', parcelaNombre: 'Río', areaSembradaM2: '6988.45' },
    ];

    expect(parcelasParaElegir(delCatalogo)).toEqual([
      { parcelaId: 'p2', texto: 'A-1 · Río', areaSembradaM2: '6988.45', elegida: false, parcial: false, cifra: '' },
      { parcelaId: 'p1', texto: 'B-2 · Loma', areaSembradaM2: '3490.00', elegida: false, parcial: false, cifra: '' },
    ]);
  });
});

describe('datosDePerdida', () => {
  it('con toda la parcela manda los m² exactos, sin reconvertirlos', () => {
    const edicion = completa();
    edicion.areaUnidad = 'manzana';
    edicion.parcelas[0]!.areaSembradaM2 = '6988.4567';
    expect(datosDePerdida(edicion, contexto).parcelas[0]!.superficieM2).toBe('6988.4567');
  });

  it('con toda la parcela manda su superficie sembrada y el porcentaje solo', () => {
    const datos = datosDePerdida(completa(), contexto);
    expect(datos.parcelas).toEqual([{ parcelaId: 'p2', superficieM2: '6988.00' }]);
    expect(datos.porcentaje).toBe('30');
    expect(datos.monto).toBeNull();
  });

  it('con solo una parte convierte lo escrito a m²', () => {
    const edicion = completa();
    Object.assign(edicion.parcelas[0]!, { parcial: true, cifra: '0.5' });
    edicion.areaUnidad = 'manzana';
    expect(Number(datosDePerdida(edicion, contexto).parcelas[0]!.superficieM2)).toBeCloseTo(3493.7, 0);
  });

  it('por monto manda el monto y no el porcentaje', () => {
    const edicion = completa();
    Object.assign(edicion, { modo: 'monto', monto: '1500,50' });
    expect(datosDePerdida(edicion, contexto)).toMatchObject({ monto: '1500.50', porcentaje: null });
  });
});

describe('faltaParaGuardar', () => {
  it('con todo escrito no falta nada', () => {
    expect(faltaParaGuardar(completa(), contexto)).toBeNull();
  });

  it('pide ciclo, causa, parcela y lo perdido, en ese orden', () => {
    const vacia = perdidaNueva('2026-12-15');
    expect(faltaParaGuardar(vacia, contexto)).toBe('Elija el ciclo.');
    expect(faltaParaGuardar({ ...vacia, cicloId: 'c1' }, contexto)).toMatch(/causa/);
    const sinParcela = { ...completa(), parcelas: [] };
    expect(faltaParaGuardar(sinParcela, contexto)).toMatch(/parcela afectada/);
    expect(faltaParaGuardar({ ...completa(), porcentaje: '' }, contexto)).toMatch(/porcentaje/);
  });

  it('la causa «otra» pide el detalle y el porcentaje no pasa de 100', () => {
    expect(faltaParaGuardar({ ...completa(), causa: 'otra' }, contexto)).toMatch(/explique/);
    expect(faltaParaGuardar({ ...completa(), porcentaje: '120' }, contexto)).toMatch(/100/);
  });

  it('una parte de la parcela sin cifra válida avisa cuál parcela', () => {
    const edicion = completa();
    Object.assign(edicion.parcelas[0]!, { parcial: true, cifra: '' });
    expect(faltaParaGuardar(edicion, contexto)).toMatch(/A-1/);
  });
});
