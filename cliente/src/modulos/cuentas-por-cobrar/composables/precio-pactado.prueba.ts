import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { avisoDelPactado, precioDistinto, precioPorRevisar, textoDelPrecio } from './precio-escrito';

const res = (precioEscrito?: string, precioEnCentavos = 500_000) => ({
  precioEnCentavos,
  pactado: true as const,
  ...(precioEscrito === undefined ? {} : { precioEscrito }),
});
const de = { nombre: 'Res en pie', total: 90_000 };

beforeEach(() => setActivePinia(createPinia()));

describe('el precio pactado en la venta', () => {
  it('sale vacío y hay que escribirlo; el igual al menor se manda', () => {
    expect([textoDelPrecio(res()), precioPorRevisar(res()), precioDistinto(res())]).toEqual(['', true, null]);
    expect(precioDistinto(res('5000.00'))).toBe(500_000);
  });

  it('debajo del menor avisa sin decir cuál es; en el menor o arriba no', () => {
    const aviso = avisoDelPactado(res('4000'), de);

    expect(aviso).toContain('debajo del menor precio permitido');
    expect(aviso).not.toContain('5,000');
    expect(avisoDelPactado(res('5000'), de)).toBeNull();
  });

  it('sin menor fijado pide autorizar el total', () => {
    expect(avisoDelPactado(res('900', 0), de)).toMatch(/Q\s900\.00/);
  });
});
