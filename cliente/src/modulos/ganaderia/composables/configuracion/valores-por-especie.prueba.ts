import { describe, expect, it } from 'vitest';
import { especiesDeLaVariable, formatoPorEspecie, textosPorEspecie, valoresPorEspecie } from './valores-por-especie';

describe('valores de configuración por especie', () => {
  it('pregunta por las especies de fábrica y las que ya tengan dato, por nombre', () => {
    expect(especiesDeLaVariable({ bubalino: 310 }, { bovino: 283 }, null).map((e) => e.nombre)).toEqual([
      'Bovinos',
      'Búfalos',
    ]);
  });

  it('va y vuelve entre el número guardado y el texto escrito', () => {
    expect(textosPorEspecie({ bovino: 45 })).toEqual({ bovino: '45' });
    expect(valoresPorEspecie({ bovino: ' 50 ', bubalino: '' })).toEqual({ bovino: 50 });
  });

  it('no acepta cero, decimales ni texto', () => {
    for (const texto of ['0', '1.5', 'x', '-3']) expect(valoresPorEspecie({ bovino: texto })).toBeNull();
  });

  it('se lee con el nombre de cada especie', () => {
    expect(formatoPorEspecie({ bubalino: 60, bovino: 45 })).toBe('Bovinos: 45 · Búfalos: 60');
  });
});
