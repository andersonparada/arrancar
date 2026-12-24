import { describe, expect, it } from 'vitest';
import type { CatalogosDeCultivos } from '../../servicios/catalogos-de-cultivos.api';
import {
  ayudaSinParcela,
  faltaDeLaParcela,
  opcionesDeParcelas,
  parcelaPorMandar,
  parcelasDelCicloElegido,
} from './parcela-de-la-cosecha';

const parcela = (parcelaId: string, parcelaNombre: string) => ({
  parcelaId,
  parcelaCodigo: parcelaId.toUpperCase(),
  parcelaNombre,
  areaSembradaM2: '100.00',
});
const dos = [parcela('p1', 'Vega'), parcela('p2', 'Alto')];
const una = [dos[0]!];

describe('parcelasDelCicloElegido', () => {
  const catalogos = {
    ciclosParaLabor: [{ id: 'c1', parcelas: dos }],
    ciclosCerradosParaSubproductos: [{ id: 'c2', parcelas: una }],
  } as unknown as CatalogosDeCultivos;

  it('las da de un ciclo en curso o de uno cerrado que recibe subproductos', () => {
    expect(parcelasDelCicloElegido(catalogos, 'c1')).toEqual(dos);
    expect(parcelasDelCicloElegido(catalogos, 'c2')).toEqual(una);
    expect(parcelasDelCicloElegido(catalogos, null)).toEqual([]);
  });
});

describe('parcelaPorMandar', () => {
  it('con una sola parcela es esa; si no se pide, ninguna', () => {
    expect(parcelaPorMandar(una, 'opcional', null)).toBe('p1');
    expect(parcelaPorMandar(una, 'obligatoria', null)).toBe('p1');
    expect(parcelaPorMandar(una, 'no_pedir', null)).toBeNull();
    expect(parcelaPorMandar(dos, 'no_pedir', 'p1')).toBeNull();
  });

  it('con varias no preselecciona y descarta la que no es del ciclo', () => {
    expect(parcelaPorMandar(dos, 'opcional', null)).toBeNull();
    expect(parcelaPorMandar(dos, 'opcional', 'p2')).toBe('p2');
    expect(parcelaPorMandar(dos, 'opcional', 'otra')).toBeNull();
  });
});

describe('faltaDeLaParcela', () => {
  it('solo falta si es obligatoria, hay varias y no se eligió', () => {
    expect(faltaDeLaParcela(dos, 'obligatoria', null)).toBe('Elija de qué parcela salió la cosecha.');
    expect(faltaDeLaParcela(dos, 'obligatoria', 'p1')).toBeNull();
    expect(faltaDeLaParcela(dos, 'opcional', null)).toBeNull();
    expect(faltaDeLaParcela(una, 'obligatoria', null)).toBeNull();
    expect(faltaDeLaParcela([], 'obligatoria', null)).toBeNull();
  });
});

describe('opcionesDeParcelas', () => {
  it('ordena por nombre y ofrece «No sé» solo si no es obligatoria', () => {
    expect(opcionesDeParcelas(dos, 'opcional').map(({ texto }) => texto)).toEqual([
      'No sé / varias parcelas',
      'P2 · Alto',
      'P1 · Vega',
    ]);
    expect(opcionesDeParcelas(dos, 'obligatoria')[0]).toEqual({ valor: null, texto: 'Elija la parcela' });
  });
});

describe('ayudaSinParcela', () => {
  it('menciona la renta solo a quien ve contratos', () => {
    expect(ayudaSinParcela(false)).not.toContain('renta');
    expect(ayudaSinParcela(true)).toContain('renta en porcentaje');
  });
});
