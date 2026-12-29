import { describe, expect, it } from 'vitest';
import { exigirClaseAdmitida, exigirCuentaDeRubro, OrigenDeRubroInvalido } from './origenes-de-rubro.js';
import { MEDIDAS } from './rubro.js';

const cuenta = { codigo: '5.1.01', tipo: 'resultados', esDeDetalle: true, activo: true };

describe('orígenes de un rubro', () => {
  it('admite según lo que mide el rubro', () => {
    const admite = (clase: 'cuenta' | 'concepto') =>
      MEDIDAS.filter((mide) => {
        try {
          exigirClaseAdmitida(mide, clase);
          return true;
        } catch {
          return false;
        }
      });

    expect(admite('cuenta')).toEqual(['ingreso', 'gasto']);
    expect(admite('concepto')).toEqual(['gasto', 'compra', 'inversion']);
  });

  it.each([
    ['de balance', { tipo: 'balance' }, 'de balance'],
    ['que agrupa otras', { esDeDetalle: false }, 'agrupa otras'],
    ['inactiva', { activo: false }, 'inactiva'],
  ])('no admite una cuenta %s', (_caso, cambio, mensaje) => {
    expect(() => exigirCuentaDeRubro({ ...cuenta, ...cambio })).toThrow(OrigenDeRubroInvalido);
    expect(() => exigirCuentaDeRubro({ ...cuenta, ...cambio })).toThrow(mensaje);
  });

  it('admite una cuenta de resultados de detalle y activa', () => {
    expect(() => exigirCuentaDeRubro(cuenta)).not.toThrow();
  });
});
