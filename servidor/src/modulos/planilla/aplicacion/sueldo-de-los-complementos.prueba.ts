import { describe, expect, it } from 'vitest';
import { SueldoDeLosComplementos } from './sueldo-de-los-complementos.js';

const goce = { trabajadorId: 't', primerDia: '2027-03-02', ultimoDia: '2027-03-03' };
const recibo = {
  relacionId: 'r',
  desde: '2027-03-01',
  hasta: '2027-03-07',
  baseOrdinaria: 1,
  baseVacaciones: 1,
  sueldo: 70_000,
};

const revision = new SueldoDeLosComplementos({
  historial: {
    historial: async () => new Map(),
    nombres: async () => new Map([['t', 'Juana Pérez']]),
  },
});

describe('el sueldo de los días de un complemento', () => {
  it('deja seguir si los días del goce tienen su sueldo pagado', async () => {
    await expect(revision.exigir(goce, [recibo])).resolves.toBeUndefined();
  });

  it('no deja si la ordinaria de esos días se anuló, y dice de quién', async () => {
    const rechazo = revision.exigir(goce, []);

    await expect(rechazo).rejects.toMatchObject({ codigo: 'complemento_sin_sueldo_pagado' });
    await expect(rechazo).rejects.toThrow('Juana Pérez');
  });
});
