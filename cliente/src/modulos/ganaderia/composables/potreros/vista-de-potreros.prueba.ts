import { describe, expect, it } from 'vitest';
import type { Potrero } from '../../servicios/potreros.api';
import { vistaDePotreros } from './vista-de-potreros';

const potrero = (nombre: string, localidadId: string, dePastoreo: boolean) =>
  ({ parcelaId: nombre, nombre, localidadId, dePastoreo }) as Potrero;

const TODOS = [potrero('Tabacal', 'f-1', false), potrero('Aguada', 'f-1', true), potrero('Papaya', 'f-2', false)];
const nombres = (finca: string | null, verDemas: boolean) =>
  vistaDePotreros(TODOS, finca, verDemas).visibles.map(({ nombre }) => nombre);

describe('lista de potreros', () => {
  it('de entrada solo las de pastoreo y cuenta las demás', () => {
    expect(nombres(null, false)).toEqual(['Aguada']);
    expect(vistaDePotreros(TODOS, null, false).demas).toBe(2);
    expect(vistaDePotreros(TODOS, 'f-1', false).demas).toBe(1);
  });

  it('al pedirlas salen todas, las de pastoreo primero', () => {
    expect(nombres(null, true)).toEqual(['Aguada', 'Tabacal', 'Papaya']);
    expect(nombres('f-2', true)).toEqual(['Papaya']);
  });
});
