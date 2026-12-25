import { describe, expect, it } from 'vitest';
import { avisosDelDeposito, dejarAvisos, olvidarAvisos } from './avisos-del-deposito';

describe('avisos de un depósito que quedan en pantalla', () => {
  it('se guardan por depósito hasta que se sale de su ficha', () => {
    dejarAvisos('d1', ['Cuente de nuevo.']);
    dejarAvisos('d2', []);

    expect(avisosDelDeposito('d1')).toEqual(['Cuente de nuevo.']);
    expect(avisosDelDeposito('d2')).toEqual([]);
    olvidarAvisos('d1');
    expect(avisosDelDeposito('d1')).toEqual([]);
  });
});
