import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { efectoDeAnularLaDevolucion } from './efecto-de-anular';

beforeEach(() => setActivePinia(createPinia()));

describe('lo que se dice antes de anular una devolución', () => {
  it('sin dinero entregado no deja un punto suelto', () => {
    const texto = efectoDeAnularLaDevolucion({ total: '100.00', entregado: '0.00' });
    expect(texto).toContain('contar como vendida. No se puede deshacer');
    expect(texto).not.toContain('otra persona');
  });

  it('con dinero entregado dice que vuelve a entrar', () => {
    expect(efectoDeAnularLaDevolucion({ total: '100.00', entregado: '40.00' })).toMatch(/40\.00\) vuelve a entrar\./);
  });
});
