import { describe, expect, it } from 'vitest';
import { notasDelRecargo } from './notas-del-recargo.js';

const producido = { cantidad: '20.00', unidad: 'caja' } as never;

describe('nota del precio con recargo', () => {
  it('a destajo habla de la unidad y no de la hora extra; con las dos clases, las dos notas', () => {
    expect(notasDelRecargo([{ producido }])).toEqual(['El precio de cada unidad con recargo ya lo incluye.']);
    expect(notasDelRecargo([{}])).toEqual(['El precio de la hora extra ya incluye su recargo.']);
    expect(notasDelRecargo([{}, { producido }])).toHaveLength(2);
    expect(notasDelRecargo([])).toEqual([]);
  });
});
