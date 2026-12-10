import { describe, expect, it } from 'vitest';
import {
  agregarAnimales,
  alternarAnimal,
  enOtroLote,
  estaElegido,
  hayVariasFincas,
  rotuloDeAnimal,
  type AnimalElegible,
} from './seleccion-de-animales';

const animal = (id: string, extra: Partial<AnimalElegible> = {}): AnimalElegible => ({
  id,
  arete: id.toUpperCase(),
  nombre: null,
  categoria: 'vaca',
  localidadId: 'finca-1',
  localidadNombre: 'La Esperanza',
  parcelaNombre: null,
  loteId: null,
  loteNombre: null,
  ...extra,
});

describe('selección de animales', () => {
  it('alterna: marca y desmarca sin tocar los demás', () => {
    const uno = animal('a1');
    const dos = animal('a2');
    const marcados = alternarAnimal(alternarAnimal([], uno), dos);
    expect(marcados.map((a) => a.id)).toEqual(['a1', 'a2']);
    expect(alternarAnimal(marcados, uno).map((a) => a.id)).toEqual(['a2']);
    expect(estaElegido(marcados, 'a1')).toBe(true);
  });

  it('agregar varios no repite a los que ya estaban', () => {
    const resultado = agregarAnimales([animal('a1')], [animal('a1'), animal('a2')]);
    expect(resultado.map((a) => a.id)).toEqual(['a1', 'a2']);
  });

  it('avisa si los elegidos son de varias fincas', () => {
    expect(hayVariasFincas([animal('a1'), animal('a2')])).toBe(false);
    expect(hayVariasFincas([animal('a1'), animal('a2', { localidadId: 'finca-2' })])).toBe(true);
    expect(hayVariasFincas([])).toBe(false);
  });

  it('cuenta los que están en otro lote', () => {
    const elegidos = [animal('a1'), animal('a2', { loteId: 'l1' }), animal('a3', { loteId: 'l2' })];
    expect(enOtroLote(elegidos, 'l1')).toBe(1);
    expect(enOtroLote(elegidos, null)).toBe(2);
  });

  it('el rótulo usa el arete, o el nombre, o avisa que falta', () => {
    expect(rotuloDeAnimal({ arete: '0123', nombre: 'Luna' })).toBe('0123');
    expect(rotuloDeAnimal({ arete: null, nombre: 'Luna' })).toBe('Luna');
    expect(rotuloDeAnimal({ arete: null, nombre: null })).toBe('Sin arete');
  });
});
