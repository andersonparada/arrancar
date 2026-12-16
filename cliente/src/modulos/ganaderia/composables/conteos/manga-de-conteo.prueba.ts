import { describe, expect, it } from 'vitest';
import {
  animalExacto,
  avisoDeAnotado,
  lineasDeLosVistos,
  potrerosSinVer,
  rotuloDelVisto,
  vistosSinPotrero,
  sePuedenArmarLasCuentas,
  type AnimalVisto,
} from './manga-de-conteo';

const animal = (id: string, categoria: string, parcelaId: string | null = null): AnimalVisto => ({
  id,
  arete: id,
  diio: null,
  nombre: null,
  especie: 'bovino',
  categoria,
  propiedad: 'propio',
  parcelaId,
});

describe('manga de conteo', () => {
  it('agrupa los vistos por categoría en toda la finca', () => {
    const lineas = lineasDeLosVistos(
      [animal('1', 'vaca', 'p1'), animal('2', 'vaca', 'p2'), animal('3', 'novilla')],
      false,
    );
    expect(lineas).toEqual([
      { parcelaId: null, especie: 'bovino', categoria: 'novilla', propiedad: 'propio', cabezasContadas: 1 },
      { parcelaId: null, especie: 'bovino', categoria: 'vaca', propiedad: 'propio', cabezasContadas: 2 },
    ]);
  });

  it('separa por potrero cuando se pide', () => {
    const lineas = lineasDeLosVistos(
      [animal('1', 'vaca', 'p1'), animal('2', 'vaca', 'p2'), animal('3', 'vaca', 'p1')],
      true,
    );
    expect(lineas.map((l) => [l.parcelaId, l.cabezasContadas])).toEqual([
      ['p1', 2],
      ['p2', 1],
    ]);
  });

  it('por potrero deja en 0 el potrero con hato donde no se vio ningún animal', () => {
    const corte = (parcelaId: string | null) => ({
      parcelaId,
      especie: 'bovino' as const,
      categoria: 'vaca',
      propiedad: 'propio' as const,
    });
    const lineas = lineasDeLosVistos([animal('1', 'vaca', 'p1')], true, [corte('p1'), corte('p2'), corte(null)]);
    expect(lineas.map((l) => [l.parcelaId, l.cabezasContadas])).toEqual([
      ['p1', 1],
      ['p2', 0],
    ]);
    expect(potrerosSinVer(lineas)).toEqual(['p2']);
  });

  it('por potrero no manda los vistos sin potrero y los señala', () => {
    const vistos = [animal('1', 'vaca', 'p1'), animal('2', 'vaca'), animal('3', 'novilla')];
    const lineas = lineasDeLosVistos(vistos, true);
    expect(lineas.map((l) => [l.parcelaId, l.categoria, l.cabezasContadas])).toEqual([['p1', 'vaca', 1]]);
    expect(lineas.some((l) => l.parcelaId === null)).toBe(false);
    expect(vistosSinPotrero(vistos, true).map(rotuloDelVisto)).toEqual(['2', '3']);
    expect(vistosSinPotrero(vistos, false)).toEqual([]);
    expect(lineasDeLosVistos(vistos, false)).toHaveLength(2);
  });

  it('por potrero con todos los vistos sin potrero no queda ninguna línea', () => {
    expect(lineasDeLosVistos([animal('1', 'vaca')], true)).toEqual([]);
  });

  it('en toda la finca no agrega potreros en 0', () => {
    const corte = { parcelaId: 'p2', especie: 'bovino' as const, categoria: 'vaca', propiedad: 'propio' as const };
    expect(lineasDeLosVistos([animal('1', 'vaca', 'p1')], false, [corte])).toHaveLength(1);
  });

  it('solo arma las cuentas si todo lo anotado es de esta sesión', () => {
    expect(sePuedenArmarLasCuentas(5, 5)).toBe(true);
    expect(sePuedenArmarLasCuentas(5, 9)).toBe(false);
    expect(sePuedenArmarLasCuentas(0, 0)).toBe(false);
  });

  it('avisa si el animal ya estaba contado', () => {
    expect(avisoDeAnotado('0123', false, 4)).toBe('0123 contado. Van 4.');
    expect(avisoDeAnotado('0123', true, 4)).toContain('ya estaba contado');
  });

  it('solo elige solo un arete exacto, nunca un parecido', () => {
    const a = animal('123', 'vaca');
    const b = animal('12', 'vaca');
    expect(animalExacto([a, b], '12')).toBe(b);
    expect(animalExacto([a], '12')).toBeNull();
    expect(animalExacto([a, b], ' ')).toBeNull();
    expect(animalExacto([a, { ...a, id: 'x' }], '123')).toBeNull();
  });
});
