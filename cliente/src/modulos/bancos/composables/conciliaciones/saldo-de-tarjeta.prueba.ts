import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { compararSaldo } from './comparacion-de-saldo';
import { delEmisorALibros, negarMonto, saldoSegunElEmisor, textoDeDiferenciaDeTarjeta } from './saldo-de-tarjeta';

beforeEach(() => setActivePinia(createPinia()));

describe('negarMonto', () => {
  it('cambia el signo', () => {
    expect(negarMonto('-4500.00')).toBe('4500.00');
    expect(negarMonto('4500.50')).toBe('-4500.50');
  });

  it('el cero no lleva signo', () => {
    expect(negarMonto('0.00')).toBe('0.00');
    expect(negarMonto('-0.00')).toBe('0.00');
  });
});

describe('delEmisorALibros', () => {
  it('lo que el emisor dice que se debe queda negativo en libros', () => {
    expect(delEmisorALibros('4,500.50')).toBe('-4500.50');
  });

  it('un saldo a favor del emisor queda positivo en libros', () => {
    expect(delEmisorALibros('-120')).toBe('120.00');
  });

  it('no inventa un importe cuando lo escrito no sirve', () => {
    expect(delEmisorALibros('abc')).toBeNull();
    expect(delEmisorALibros('1250,50')).toBeNull();
    expect(delEmisorALibros('')).toBeNull();
  });
});

describe('saldoSegunElEmisor', () => {
  it('niega solo en tarjetas', () => {
    expect(saldoSegunElEmisor('-100.00', true)).toBe('100.00');
    expect(saldoSegunElEmisor('-100.00', false)).toBe('-100.00');
  });

  it('deja pasar el nulo', () => {
    expect(saldoSegunElEmisor(null, true)).toBeNull();
  });
});

describe('la comparación de una tarjeta', () => {
  it('coincide cuando el emisor escribe lo mismo que se debe en libros', () => {
    expect(compararSaldo(delEmisorALibros('4500.00'), '-4500.00')).toEqual({ estado: 'coincide' });
  });

  it('el texto dice si el emisor pide más o menos de lo calculado', () => {
    const resultado = compararSaldo(delEmisorALibros('4520.00'), '-4500.00');
    expect(resultado).toEqual({ estado: 'difiere', diferencia: '20.00' });
    expect(textoDeDiferenciaDeTarjeta('20.00')).toContain('más que el saldo calculado');
    expect(textoDeDiferenciaDeTarjeta('-20.00')).toContain('menos que el saldo calculado');
  });
});
