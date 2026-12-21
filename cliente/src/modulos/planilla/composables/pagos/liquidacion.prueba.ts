import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  datosDeLiquidacion,
  faltanteDe,
  liquidacionInicial,
  opcionesDeDestino,
  problemasDeLiquidacion,
  resumenDeLiquidacion,
  terceroDelCustodio,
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
      custodioTerceroId: 't-1',
    };
    expect(datosDeLiquidacion(edicion, '100.00')).toEqual({
      devuelto: '60.00',
      faltante: '40.00',
      cuentaBancariaId: 'c',
      motivoDeFaltante: 'Se pagó de más a un jornalero',
      destinoDelFaltante: 'cuenta_por_cobrar_al_custodio',
      custodioTerceroId: 't-1',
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

describe('cobro del faltante al custodio', () => {
  const conFaltante = {
    ...liquidacionInicial('100.00'),
    devuelto: '60',
    cuentaBancariaId: 'c',
    motivoDeFaltante: 'Se pagó de más a un jornalero',
    destino: 'cuenta_por_cobrar_al_custodio' as const,
  };

  it('cobrar el faltante pide el tercero y lo manda; la pérdida no lo manda', () => {
    expect(problemasDeLiquidacion(conFaltante, '100.00')).toEqual({
      custodioTerceroId: 'Elija a quién se le cobra el faltante.',
    });
    expect(datosDeLiquidacion({ ...conFaltante, custodioTerceroId: 't-1' }, '100.00')).toMatchObject({
      custodioTerceroId: 't-1',
    });
    expect(
      datosDeLiquidacion({ ...conFaltante, destino: 'perdida', custodioTerceroId: 't-1' }, '100.00'),
    ).not.toHaveProperty('custodioTerceroId');
  });

  it('«se le cobra al custodio» está deshabilitada sin tercero o si la empresa no lo permite, y dice por qué', () => {
    const [sinTercero] = opcionesDeDestino({ custodioTerceroId: '' }, true);
    const [conTercero] = opcionesDeDestino({ custodioTerceroId: 't-1' }, true);
    const [noPermitido] = opcionesDeDestino({ custodioTerceroId: 't-1' }, false);

    expect(sinTercero).toMatchObject({ deshabilitada: true, texto: expect.stringContaining('primero elija a quién') });
    expect(conTercero).toMatchObject({ deshabilitada: false, texto: 'Se le cobra al custodio' });
    expect(noPermitido).toMatchObject({ deshabilitada: true, texto: expect.stringContaining('no lo permite') });
  });

  it('la pérdida siempre se puede escoger', () => {
    expect(opcionesDeDestino({ custodioTerceroId: '' }, false)[1]).toMatchObject({
      valor: 'perdida',
      deshabilitada: false,
    });
  });

  it('propone el tercero que se llama igual que el custodio, solo si es uno', () => {
    const terceros = [
      { valor: 't-1', texto: 'Ana Pérez' },
      { valor: 't-2', texto: 'Luis Gómez' },
    ];

    expect(terceroDelCustodio(terceros, ' ana pérez ')).toBe('t-1');
    expect(terceroDelCustodio(terceros, 'Otra persona')).toBe('');
    expect(terceroDelCustodio([...terceros, { valor: 't-3', texto: 'Ana Pérez' }], 'Ana Pérez')).toBe('');
  });
});
