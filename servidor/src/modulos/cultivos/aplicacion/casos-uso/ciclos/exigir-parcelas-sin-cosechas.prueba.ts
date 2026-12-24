import { describe, expect, it } from 'vitest';
import type { ReferenciasDeSiembras } from '../../puertos/siembras.js';
import { exigirParcelasSinCosechas } from './exigir-parcelas-sin-cosechas.js';

const conCosechas = (filas: Array<{ codigo: string; nombre: string } | null>) =>
  ({ parcelasConCosechas: async () => filas }) as unknown as ReferenciasDeSiembras;

const exigir = (filas: Array<{ codigo: string; nombre: string } | null>) =>
  exigirParcelasSinCosechas(conCosechas(filas), { cicloId: 'c', parcelaIds: ['p'] });

describe('exigirParcelasSinCosechas', () => {
  it('nombra la parcela que las tiene', async () => {
    await expect(exigir([{ codigo: 'P-1', nombre: 'El bajo' }])).rejects.toMatchObject({
      codigo: 'parcela_con_cosechas',
      message: expect.stringContaining(
        'La parcela P-1 · El bajo ya tiene cosechas en este ciclo, vigentes o anuladas, y no se puede quitar.',
      ),
    });
  });

  it('una parcela que el usuario no ve da el mismo error, sin código', async () => {
    await expect(exigir([null])).rejects.toMatchObject({
      codigo: 'parcela_con_cosechas',
      message: expect.stringContaining('Una parcela que usted no ve ya tiene cosechas'),
    });
  });

  it('sin cosechas no rechaza', async () => {
    await expect(exigir([])).resolves.toBeUndefined();
  });
});
