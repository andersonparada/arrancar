import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { textoDeDuplicados, textoFueraDeLaFecha } from './textos-de-las-altas';

const persona = { trabajadorId: 't', nombre: 'Ana', codigo: '1', trabajaDesde: '2026-03-25', terminoEl: null };

describe('avisos de las altas al repartir', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('dice desde cuándo trabaja o cuándo terminó', () => {
    expect(textoFueraDeLaFecha(persona)).toMatch(/^Trabaja aquí desde el .*2026/);
    expect(textoFueraDeLaFecha({ ...persona, terminoEl: '2026-02-01' })).toContain('hay que reingresarla');
  });

  it('avisa del posible duplicado solo si lo hay', () => {
    expect(textoDeDuplicados([])).toBe('');
    expect(textoDeDuplicados(['Ana López'])).toContain('se parece a Ana López');
  });
});
