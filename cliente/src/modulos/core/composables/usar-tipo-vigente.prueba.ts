import { nextTick, ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiTiposDeCambio } from '../servicios/tipos-de-cambio.api';
import { usarTipoVigente } from './usar-tipo-vigente';

vi.mock('../servicios/tipos-de-cambio.api', () => ({ apiTiposDeCambio: { vigente: vi.fn() } }));
const vigente = vi.mocked(apiTiposDeCambio.vigente);
const esperar = async (): Promise<void> => {
  await nextTick();
  await Promise.resolve();
  await Promise.resolve();
  await nextTick();
};

describe('usarTipoVigente', () => {
  beforeEach(() => vigente.mockReset());

  it('tras un error de red, consultar vuelve a pedir el tipo y limpia el error', async () => {
    vigente.mockRejectedValueOnce(new Error('Sin conexión')).mockResolvedValueOnce({ utilizable: true } as never);
    const { tipo, error, consultar } = usarTipoVigente(ref('USD'), ref('2026-11-20'));
    await esperar();
    expect(error.value).toBe('Sin conexión');
    expect(tipo.value).toBeNull();
    await consultar();
    expect(error.value).toBe('');
    expect(tipo.value).not.toBeNull();
  });
});
