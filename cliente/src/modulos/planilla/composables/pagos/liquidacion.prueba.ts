import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  datosDeLiquidacion,
  faltanteDe,
  liquidacionInicial,
  problemasDeLiquidacion,
  resumenDeLiquidacion,
} from './liquidacion';

beforeEach(() => setActivePinia(createPinia()));

describe('faltanteDe', () => {
  it('es lo que sobró menos lo devuelto', () => {
    expect(faltanteDe({ ...liquidacionInicial('100.00'), devuelto: '80' }, '100.00')).toBe(2000);
    expect(faltanteDe(liquidacionInicial('100.00'), '100.00')).toBe(0);
  });

  it('es nulo si devolvió más de lo que sobró o escribió algo inválido', () => {
    expect(faltanteDe({ ...liquidacionInicial('100.00'), devuelto: '120' }, '100.00')).toBeNull();
    expect(faltanteDe({ ...liquidacionInicial('100.00'), devuelto: 'abc' }, '100.00')).toBeNull();
  });
});

describe('problemasDeLiquidacion', () => {
  it('devolviendo todo solo pide la cuenta del depósito', () => {
    expect(Object.keys(problemasDeLiquidacion(liquidacionInicial('100.00'), '100.00'))).toEqual(['cuentaBancariaId']);
    expect(problemasDeLiquidacion({ ...liquidacionInicial('100.00'), cuentaBancariaId: 'c' }, '100.00')).toEqual({});
  });

  it('un faltante pide motivo y destino', () => {
    const edicion = { ...liquidacionInicial('100.00'), devuelto: '0' };
    expect(Object.keys(problemasDeLiquidacion(edicion, '100.00'))).toEqual(['motivoDeFaltante', 'destinoDelFaltante']);
  });

  it('no pide cuenta si no devuelve nada', () => {
    const edicion = {
      ...liquidacionInicial('100.00'),
      devuelto: '0',
      motivoDeFaltante: 'Se perdió en el camino',
      destino: 'perdida' as const,
    };
    expect(problemasDeLiquidacion(edicion, '100.00')).toEqual({});
  });

  it('un monto fuera de rango se dice en devuelto', () => {
    expect(problemasDeLiquidacion({ ...liquidacionInicial('100.00'), devuelto: '500' }, '100.00')).toHaveProperty(
      'devuelto',
    );
  });
});

describe('datosDeLiquidacion', () => {
  it('manda lo devuelto y el faltante calculado, con motivo y destino solo si falta', () => {
    const edicion = {
      ...liquidacionInicial('100.00'),
      devuelto: '60',
      cuentaBancariaId: 'c',
      motivoDeFaltante: ' Se pagó de más a un jornalero ',
      destino: 'cuenta_por_cobrar_al_custodio' as const,
    };
    expect(datosDeLiquidacion(edicion, '100.00')).toEqual({
      devuelto: '60.00',
      faltante: '40.00',
      cuentaBancariaId: 'c',
      motivoDeFaltante: 'Se pagó de más a un jornalero',
      destinoDelFaltante: 'cuenta_por_cobrar_al_custodio',
    });
    const sinFaltante = datosDeLiquidacion({ ...liquidacionInicial('100.00'), cuentaBancariaId: 'c' }, '100.00');
    expect(sinFaltante).not.toHaveProperty('motivoDeFaltante');
    expect(sinFaltante.faltante).toBe('0.00');
  });
});

describe('resumenDeLiquidacion', () => {
  it('avisa que el faltante no se deshace', () => {
    expect(resumenDeLiquidacion({ ...liquidacionInicial('100.00'), devuelto: '60' }, '100.00')).toContain('faltante');
    expect(resumenDeLiquidacion(liquidacionInicial('100.00'), '100.00')).toContain('no falta nada');
  });
});
