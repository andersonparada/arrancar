import { describe, expect, it } from 'vitest';
import { motivoParaNoElegir, pendientesSegunActividad, textosDePendientes } from './pendientes-de-la-manga';

const base = { diio: null, nombre: null };
const lote = [
  { ...base, id: 'v1', arete: '10', categoria: 'vaca' },
  { ...base, id: 't1', arete: '11', categoria: 'toro' },
  { ...base, id: 'c1', arete: null, categoria: 'ternera' },
  { ...base, id: 'c2', arete: '12', categoria: 'ternero' },
];
const ids = (animales: { id: string }[]): string[] => animales.map((a) => a.id);

describe('pendientes de la manga según la actividad', () => {
  it('al pesar faltan todos los que no se han pesado', () => {
    expect(ids(pendientesSegunActividad(lote, 'pesaje', [{ animalId: 'v1' }]))).toEqual(['t1', 'c1', 'c2']);
  });

  it('en servicios y palpación solo cuentan las hembras', () => {
    expect(ids(pendientesSegunActividad(lote, 'servicios', []))).toEqual(['v1', 'c1']);
    expect(ids(pendientesSegunActividad(lote, 'palpacion', [{ animalId: 'v1' }]))).toEqual(['c1']);
  });

  it('en destete solo las crías', () => {
    expect(ids(pendientesSegunActividad(lote, 'destete', []))).toEqual(['c1', 'c2']);
  });

  it('en aretear solo las crías sin arete', () => {
    expect(ids(pendientesSegunActividad(lote, 'aretear', []))).toEqual(['c1']);
  });
});

describe('elegir en aretear', () => {
  it('rechaza al animal que ya tiene arete y explica por qué', () => {
    expect(motivoParaNoElegir('aretear', lote[0]!)).toContain('ya tiene el arete 10');
  });

  it('acepta al que no tiene arete y no estorba en otras actividades', () => {
    expect(motivoParaNoElegir('aretear', lote[2]!)).toBeNull();
    expect(motivoParaNoElegir('servicios', lote[0]!)).toBeNull();
  });
});

describe('textos del bloque de pendientes', () => {
  it('cambian con la actividad', () => {
    expect(textosDePendientes('aretear').titulo).toBe('Crías sin arete');
    expect(textosDePendientes('pesaje').titulo).toBe('Faltan por pesar');
  });
});
