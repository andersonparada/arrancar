import { describe, expect, it } from 'vitest';
import { SueldoDeLosComplementos } from './sueldo-de-los-complementos.js';

const goce = {
  novedadId: 'n',
  trabajadorId: 't',
  primerDia: '2027-03-02',
  ultimoDia: '2027-03-03',
  pago: 'con_su_sueldo',
};
const recibo = { desde: '2027-03-01', hasta: '2027-03-07', baseOrdinaria: 1, baseVacaciones: 1, sueldo: 70_000 };

function revision(recibos: (typeof recibo)[]) {
  return new SueldoDeLosComplementos({
    goces: { completadosEn: async () => [{ ...goce, pago: 'con_su_sueldo' }] },
    historial: {
      historial: async () => new Map([['t', { recibos, pagos: [], goces: [], provisiones: [] }]]),
      nombres: async () => new Map([['t', 'Juana Pérez']]),
    },
  });
}

describe('el sueldo de los complementos de una planilla', () => {
  it('deja aprobar si los días del goce siguen pagados', async () => {
    await expect(revision([recibo]).exigirEnLaPlanilla('p')).resolves.toBeUndefined();
  });

  it('no deja si la ordinaria de esos días se anuló, y dice de quién', async () => {
    const rechazo = revision([]).exigirEnLaPlanilla('p');

    await expect(rechazo).rejects.toMatchObject({ codigo: 'complemento_sin_sueldo_pagado' });
    await expect(rechazo).rejects.toThrow('Juana Pérez');
  });
});
