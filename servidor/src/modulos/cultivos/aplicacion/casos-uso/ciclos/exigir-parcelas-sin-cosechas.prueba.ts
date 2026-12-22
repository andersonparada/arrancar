import { describe, expect, it } from 'vitest';
import type { ReferenciasDeSiembras } from '../../puertos/siembras.js';
import { exigirParcelasSinCosechas } from './exigir-parcelas-sin-cosechas.js';

const conCosechas = (codigos: Array<string | null>) =>
  ({ parcelasConCosechas: async () => codigos }) as unknown as ReferenciasDeSiembras;

const exigir = (codigos: Array<string | null>) =>
  exigirParcelasSinCosechas(conCosechas(codigos), { cicloId: 'c', parcelaIds: ['p'] });

describe('exigirParcelasSinCosechas', () => {
  it('nombra la parcela que las tiene', async () => {
    await expect(exigir(['P-1'])).rejects.toMatchObject({
      codigo: 'parcela_con_cosechas',
      message: expect.stringContaining('La parcela P-1 tiene'),
    });
  });

  it('una parcela que el usuario no ve da el mismo error, sin código', async () => {
    await expect(exigir([null])).rejects.toMatchObject({
      codigo: 'parcela_con_cosechas',
      message: expect.stringContaining('Una parcela que usted no ve tiene cosechas'),
    });
  });

  it('sin cosechas no rechaza', async () => {
    await expect(exigir([])).resolves.toBeUndefined();
  });
});
