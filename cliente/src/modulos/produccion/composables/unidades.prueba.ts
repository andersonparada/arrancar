import { describe, expect, it } from 'vitest';
import { cuantos, enFrase, losDe, unidadEnPlural, unidadSegun } from './unidades';

describe('unidades como se habla', () => {
  it('pluraliza y pone en minúscula los nombres del catálogo', () => {
    const nombres = ['Litro', 'Libra', 'Galón', 'Quintal', 'Unidad', 'Tonelada métrica', 'Saco de 100 lb', 'lb'];

    expect(nombres.map(unidadEnPlural)).toEqual([
      ...['litros', 'libras', 'galones', 'quintales', 'unidades', 'toneladas métricas', 'sacos de 100 lb', 'lb'],
    ]);
  });

  it('deja en singular justo uno', () => {
    expect([unidadSegun('1.0000', 'Libra'), unidadSegun('0.5', 'Libra'), unidadSegun(100, 'Litro')]).toEqual([
      ...['libra', 'libras', 'litros'],
    ]);
  });

  it('concuerda el género', () => {
    expect([cuantos('Litro'), cuantos('Libra'), losDe('Galón'), losDe('Unidad')]).toEqual([
      ...['Cuántos', 'Cuántas', 'los', 'las'],
    ]);
  });

  it('respeta los nombres propios y las siglas', () => {
    expect([enFrase('Queso fresco'), enFrase('Queso Chancol'), enFrase('ML')]).toEqual([
      ...['queso fresco', 'Queso Chancol', 'ML'],
    ]);
  });
});
