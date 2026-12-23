import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { usarFichaDeCastigo } from './usar-ficha-de-castigo';

beforeEach(() => setActivePinia(createPinia()));

describe('abrir la ficha de un castigo', () => {
  it('no falla mientras el castigo todavía no ha llegado', () => {
    expect(() => usarFichaDeCastigo(() => 'k1')).not.toThrow();
  });
});
