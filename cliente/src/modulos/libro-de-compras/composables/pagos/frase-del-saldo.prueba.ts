import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { fraseDelSaldo } from './frase-del-saldo';

beforeEach(() => setActivePinia(createPinia()));

describe('la frase del saldo de la compra', () => {
  it('no dice que no queda nada si falta aclarar el pago', () => {
    expect(fraseDelSaldo(0, true)).toContain('falta aclarar');
    expect(fraseDelSaldo(0, false)).toBe('No queda nada pendiente.');
    expect(fraseDelSaldo(25, false)).toContain('Falta por pagar');
    expect(fraseDelSaldo(-25, false)).toContain('El proveedor le debe');
  });
});
